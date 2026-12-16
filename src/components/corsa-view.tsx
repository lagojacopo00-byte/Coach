"use client";

import { zone2Share, type Zone2Share } from "../domain/extras";
import Link from "next/link";
import { useState } from "react";
import { fetchGarminActivities, garminErrorText } from "../data/garmin-client";
import { errorText, fetchStravaActivities } from "../data/strava-client";
import { formatDuration, formatPaceOrDash, KIND_SHORT, shortDate } from "../domain/guidance";
import { PLAN_WEEKS } from "../domain/plan.seed";
import { type AppState } from "../domain/state";
import { kmInsights, runStats, type RunStats } from "../domain/stats";
import { notImported, type ImportedActivity } from "../domain/strava";
import { trendSeries } from "../domain/views";
import { weekForDate } from "../domain/week";
import { useGarminStatus } from "./garmin-card";
import { applyImport } from "./import-runs";
import { KIND_STYLE } from "./kind-style";
import { plannedKindOn, RunForm } from "./run-form";
import { useStravaStatus } from "./strava-card";
import { TrendChart } from "./trend-charts";
import { IconRuns, IconStretch, IconTimer } from "./icons";
import { btnPrimary, btnSecondary, Card, CheckBadge, Section } from "./ui";
import { WithCoach } from "./with-coach";

const km1 = (n: number) => `${n.toFixed(1).replace(".", ",")} km`;

export function CorsaView() {
  return <WithCoach>{({ state, today }) => <Content state={state} today={today} />}</WithCoach>;
}

function Content({ state, today }: { state: AppState; today: string }) {
  const stats = runStats(state.runs, today);
  const trend = trendSeries(state, PLAN_WEEKS, today);
  const cur = weekForDate(today);
  const thisWeekKm = cur ? (trend[cur.index]?.actualKm ?? 0) : 0;
  const thisWeekPlanned = cur ? (trend[cur.index]?.plannedKm ?? 0) : 0;
  const insights = kmInsights(stats);
  const z2Week = cur ? zone2Share(state.runs.filter((r) => r.date >= cur.start && r.date <= cur.end), state.profile.lthr) : undefined;
  const z2All = zone2Share(state.runs, state.profile.lthr);

  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <DashTile href="/corsa/simulatore" label="Simulatore" sub="5K · 10K · mezza · maratona" Icon={IconTimer} primary />
        <DashTile href="/mobilita" label="Mobilità" sub="3 routine" Icon={IconStretch} />
        <DashTile href="/corsa/tutte" label="Tutte le corse" sub={`${state.runs.length} registrate`} Icon={IconRuns} />
      </div>

      <div className="mt-3">
        <AddRunBox state={state} today={today} />
      </div>

      <Card className="mt-3">
        <TrendChart title="Km a settimana" unit="km" data={trend} pick={(p) => ({ planned: p.plannedKm, actual: p.actualKm })} currentIndex={cur?.index} />
        <div className="mt-4 grid grid-cols-2 gap-2">
          {cur ? <Tile label="Questa settimana" value={km1(thisWeekKm)} sub={`previsti ~${thisWeekPlanned.toFixed(0)} km`} /> : null}
          <Tile
            label="Ultimi 7 giorni"
            value={km1(stats.last7Km)}
            sub={stats.last7ChangePct !== undefined ? `${stats.last7ChangePct >= 0 ? "+" : ""}${stats.last7ChangePct.toFixed(0)}% sui 7 precedenti` : undefined}
          />
          {stats.avg4WeeksKm !== undefined ? <Tile label="Media ultime settimane" value={km1(stats.avg4WeeksKm)} sub="settimane complete" /> : null}
          <Tile label="Totale" value={km1(stats.totalKm)} sub={`${stats.runs} ${stats.runs === 1 ? "corsa" : "corse"}`} />
        </div>
        {insights.length > 0 ? (
          <ul className="mt-4 space-y-1.5 text-sm text-zinc-700 dark:text-zinc-300">
            {insights.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        ) : null}
      </Card>

      <Curiosities stats={stats} z2Week={z2Week} z2All={z2All} />
    </>
  );
}

function DashTile({ href, label, sub, Icon, primary = false }: { href: string; label: string; sub: string; Icon: (p: { className?: string }) => React.JSX.Element; primary?: boolean }) {
  return (
    <Link
      href={href}
      className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl p-2 text-center shadow-sm ${primary ? "bg-orange-500 text-white active:bg-orange-600" : "border border-zinc-200 bg-white active:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:active:bg-zinc-800"}`}
    >
      <Icon className="h-8 w-8" />
      <span className="text-sm font-bold leading-tight">{label}</span>
      <span className={`text-[11px] leading-tight ${primary ? "opacity-90" : "text-zinc-500"}`}>{sub}</span>
    </Link>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-800/60">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="text-xl font-bold tabular-nums">{value}</p>
      {sub ? <p className="text-xs text-zinc-500">{sub}</p> : null}
    </div>
  );
}

function Curiosities({ stats: s, z2Week, z2All }: { stats: RunStats; z2Week?: Zone2Share; z2All?: Zone2Share }) {
  const tiles: { label: string; value: string; sub?: string }[] = [];
  if (s.longest) tiles.push({ label: "Corsa più lunga", value: km1(s.longest.km), sub: shortDate(s.longest.date) });
  if (s.bestWeek) tiles.push({ label: "Settimana migliore", value: km1(s.bestWeek.km), sub: `settimana ${s.bestWeek.index}` });
  if (s.avgPaceSecPerKm) tiles.push({ label: "Passo medio", value: `${formatPaceOrDash(s.avgPaceSecPerKm)}/km`, sub: "su tutte le corse" });
  if (s.easyAvgHr) tiles.push({ label: "FC media negli easy", value: `${s.easyAvgHr} bpm`, sub: `${s.easyHrCount} ${s.easyHrCount === 1 ? "corsa" : "corse"} con FC` });
  const z2Sub = (z: Zone2Share) => (z.measured === 0 ? "stima dalla FC media" : z.estimated > 0 ? "in parte stimato" : "dal Garmin");
  if (z2Week) tiles.push({ label: "Tempo in Z2, questa settimana", value: `${z2Week.pct}%`, sub: z2Sub(z2Week) });
  if (z2All) tiles.push({ label: "Tempo in Z2, totale", value: `${z2All.pct}%`, sub: z2Sub(z2All) });
  if (s.totalElevationM > 0) tiles.push({ label: "Dislivello totale", value: `${Math.round(s.totalElevationM)} m` });
  if (s.monthKm > 0) tiles.push({ label: "Questo mese", value: km1(s.monthKm) });
  if (s.daysSinceLast !== undefined) tiles.push({ label: "Dall'ultima corsa", value: s.daysSinceLast === 0 ? "oggi" : `${s.daysSinceLast} ${s.daysSinceLast === 1 ? "giorno" : "giorni"}` });
  if (tiles.length === 0) return null;
  return (
    <>
      <Card className="mt-3">
        <div className="grid grid-cols-2 gap-2">
          {tiles.map((t) => (
            <Tile key={t.label} {...t} />
          ))}
        </div>
        {s.paceByKind.length > 0 ? (
          <div className="mt-4">
            <p className="mb-1.5 text-sm font-semibold">Passo per tipo di corsa</p>
            <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
              {s.paceByKind.map((k) => (
                <li key={k.kind} className="flex items-center justify-between gap-2 py-1.5">
                  <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${KIND_STYLE[k.kind].cell}`}>{KIND_SHORT[k.kind]}</span>
                  <span className="text-zinc-500">{km1(k.km)} · {k.count} {k.count === 1 ? "corsa" : "corse"}</span>
                  <span className="font-semibold tabular-nums">{formatPaceOrDash(k.avgPaceSecPerKm)}/km</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>
    </>
  );
}

/** "Aggiungi corsa": si apre con l'import da Garmin/Strava (se attivo) e il form a mano. */
function AddRunBox({ state, today }: { state: AppState; today: string }) {
  const [prefill, setPrefill] = useState<ImportedActivity | undefined>();
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState(false);
  return (
    <Section title="Aggiungi corsa">
      <div className="space-y-3">
        <ImportBox state={state} onPick={(a) => { setSaved(false); setPrefill(a); setRound((n) => n + 1); }} />
        {saved ? <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"><CheckBadge /> Corsa salvata</p> : null}
        <p className="text-sm font-semibold">{prefill ? `Dati da ${prefill.source === "garmin" ? "Garmin" : "Strava"}: controlla e salva` : "Scrivi i dati a mano"}</p>
        <RunForm
          key={`${prefill?.source ?? "m"}-${prefill?.id ?? 0}-${round}`}
          date={prefill?.date ?? today}
          defaultKind={plannedKindOn(prefill?.date ?? today)}
          prefill={prefill}
          dateEditable
          onSaved={() => { setPrefill(undefined); setRound((n) => n + 1); setSaved(true); }}
        />
      </div>
    </Section>
  );
}

function ImportBox({ state, onPick }: { state: AppState; onPick: (a: ImportedActivity) => void }) {
  const garmin = useGarminStatus();
  const strava = useStravaStatus();
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<ImportedActivity[] | undefined>();
  const [msg, setMsg] = useState<string | undefined>();
  const source = garmin?.unlocked ? "garmin" : strava?.connected ? "strava" : undefined;

  if (!source) {
    return (
      <p className="text-sm text-zinc-500">
        {garmin?.configured ? "Per importare dal Garmin sblocca prima l'import dal Profilo." : "Per importare le corse dal Garmin, attiva l'import dal Profilo."}
      </p>
    );
  }
  const label = source === "garmin" ? "Garmin" : "Strava";

  async function load() {
    setBusy(true);
    setMsg(undefined);
    const r = source === "garmin" ? await fetchGarminActivities() : await fetchStravaActivities();
    setBusy(false);
    if (!r.ok) return setMsg(source === "garmin" ? garminErrorText(r.error as never) : errorText(r.error as never));
    const fresh = notImported(state.runs, r.activities);
    setItems(fresh);
    if (fresh.length === 0) setMsg(`Nessuna corsa nuova su ${label} negli ultimi 30 giorni.`);
  }

  return (
    <div className="space-y-2">
      <button type="button" className={`${btnPrimary} w-full`} disabled={busy} onClick={load}>
        {busy ? `Cerco su ${label}…` : `Cerca le ultime corse su ${label}`}
      </button>
      {items && items.length > 0 ? (
        <>
          <ul className="space-y-2">
            {items.map((a) => (
              <li key={`${a.source}-${a.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-medium">{a.name}</span>
                  <span className="text-zinc-500">{shortDate(a.date)} · {km1(a.km)}{a.durationSec > 0 ? ` · ${formatDuration(a.durationSec)}` : ""}</span>
                </span>
                <button type="button" className={`${btnSecondary} !min-h-10 shrink-0 !px-3`} onClick={() => onPick(a)}>Usa</button>
              </li>
            ))}
          </ul>
          <button type="button" className={`${btnSecondary} w-full`} onClick={() => { setMsg(applyImport(items)); setItems(undefined); }}>
            Importa tutte ({items.length})
          </button>
        </>
      ) : null}
      {msg ? <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">{msg}</p> : null}
    </div>
  );
}
