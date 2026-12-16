/**
 * Script per l'app gratuita Scriptable (iPhone): disegna il widget con gli anelli (stile Apple Watch) e
 * l'allenamento di oggi. Legge i dati da Supabase con il link segreto del widget.
 */
export interface WidgetScriptConfig {
  url: string;
  key: string;
  token: string;
}

export function widgetScript(cfg: WidgetScriptConfig): string {
  return `// Coach Maratona — widget. Incolla tutto in Scriptable, poi aggiungi un widget Scriptable alla Home.
const CFG = ${JSON.stringify(cfg)};

async function load() {
  const r = new Request(CFG.url + "/rest/v1/rpc/widget_data");
  r.method = "POST";
  r.headers = { apikey: CFG.key, "Content-Type": "application/json" };
  r.body = JSON.stringify({ t: CFG.token });
  return await r.loadJSON();
}

function arc(ctx, cx, cy, radius, frac, hex, width) {
  const back = new Path();
  back.addEllipse(new Rect(cx - radius, cy - radius, radius * 2, radius * 2));
  ctx.addPath(back);
  ctx.setStrokeColor(new Color(hex, 0.22));
  ctx.setLineWidth(width);
  ctx.strokePath();
  if (!(frac > 0)) return;
  const p = new Path();
  const end = Math.min(1, frac) * 360;
  for (let a = 0; a <= end; a += 3) {
    const t = ((a - 90) * Math.PI) / 180;
    const pt = new Point(cx + radius * Math.cos(t), cy + radius * Math.sin(t));
    if (a === 0) p.move(pt); else p.addLine(pt);
  }
  ctx.addPath(p);
  ctx.setStrokeColor(new Color(hex));
  ctx.setLineWidth(width);
  ctx.strokePath();
}

function ringsImage(rings) {
  const ctx = new DrawContext();
  ctx.size = new Size(300, 300);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  rings.slice(0, 3).forEach((r, i) => {
    arc(ctx, 150, 150, 130 - i * 38, r.planned > 0 ? r.done / r.planned : 0, r.from, 28);
  });
  return ctx.getImage();
}

const df = new DateFormatter();
df.dateFormat = "yyyy-MM-dd";
const today = df.string(new Date());

const w = new ListWidget();
w.backgroundColor = new Color("#111113");
w.setPadding(14, 14, 14, 14);

try {
  const data = await load();
  const day = data && data.days ? data.days[today] : undefined;
  const row = w.addStack();
  row.centerAlignContent();
  if (data && data.rings && data.rings.length) {
    const img = row.addImage(ringsImage(data.rings));
    img.imageSize = new Size(96, 96);
    row.addSpacer(14);
  }
  const col = row.addStack();
  col.layoutVertically();
  const head = col.addText(today === (data && data.today) ? "OGGI" : "OGGI · apri l'app per aggiornare");
  head.font = Font.boldSystemFont(11);
  head.textColor = new Color("#ff9f0a");
  col.addSpacer(2);
  const title = col.addText(day ? (day.done ? "✓ " : "") + day.title : "Apri Coach");
  title.font = Font.boldSystemFont(20);
  title.textColor = Color.white();
  title.minimumScaleFactor = 0.7;
  if (day && day.detail) {
    const d = col.addText(day.detail);
    d.font = Font.mediumSystemFont(14);
    d.textColor = new Color("#d1d1d6");
  }
  col.addSpacer(6);
  if (data && data.rings) {
    data.rings.forEach((r) => {
      const t = col.addText(r.label + " " + (r.label === "Km" ? Math.round(r.done) + "/" + Math.round(r.planned) : r.done + "/" + r.planned));
      t.font = Font.systemFont(11);
      t.textColor = new Color(r.from);
    });
  }
  w.addSpacer();
  const foot = w.addText(data && data.daysToRace !== undefined ? data.daysToRace + " giorni a Roma" : "");
  foot.font = Font.systemFont(11);
  foot.textColor = new Color("#8e8e93");
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
} catch (e) {
  const t = w.addText("Coach: non riesco a leggere i dati");
  t.textColor = Color.white();
}

if (config.runsInWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();
`;
}
