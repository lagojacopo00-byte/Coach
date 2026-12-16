"use client";

import { zone2Share, type Zone2Share } from "../domain/extras";
import Link from "next/link";
import { formatPaceOrDash, KIND_SHORT, shortDate } from "../domain/guidance";
import { PLAN_WEEKS } from "../domain/plan.seed";
import { type AppState } from "../domain/state";
import { kmInsights, runStats, type RunStats } from "../domain/stats";
import { trendSeries } from "../domain/views";
import { weekForDate } from "../domain/week";
import { KIND_STYLE } from "./kind-style";
import { TrendChart } from "./trend-charts";
import { IconRuns, IconStretch, IconTimer } from "./icons";
import { Card } from "./ui";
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
        <DashTile href="/corsa/simulatore" label="Simulatore" sub="5K · 10K · mezza · maratona" Icon={IconTimer} grad="from-orange-400 to-rose-500" />
        <DashTile href="/mobilita" label="Mobilità" sub="3 routine" Icon={IconStretch} grad="from-teal-400 to-emerald-500" />
        <DashTile href="/corsa/tutte" label="Tutte le corse" sub={`${state.runs.length} registrate`} Icon={IconRuns} grad="from-sky-400 to-indigo-500" />
      </div>

      <Card className="mt-3">
        <TrendChart title="Km a settimana" unit="km" data={trend} pick={(p) => ({ planned: p.plannedKm, actual: p.actualKm })} currentIndex={cur?.index} />
        <div className="mt-4 grid grid-cols-2 gap-2">
          {cur ? <Tile tone={0} label="Questa settimana" value={km1(thisWeekKm)} sub={`previsti ~${thisWeekPlanned.toFixed(0)} km`} /> : null}
          <Tile
            tone={1}
            label="Ultimi 7 giorni"
            value={km1(stats.last7Km)}
            sub={stats.last7ChangePct !== undefined ? `${stats.last7ChangePct >= 0 ? "+" : ""}${stats.last7ChangePct.toFixed(0)}% sui 7 precedenti` : undefined}
          />
          {stats.avg4WeeksKm !== undefined ? <Tile tone={2} label="Media ultime settimane" value={km1(stats.avg4WeeksKm)} sub="settimane complete" /> : null}
          <Tile tone={3} label="Totale" value={km1(stats.totalKm)} sub={`${stats.runs} ${stats.runs === 1 ? "corsa" : "corse"}`} />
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

function DashTile({ href, label, sub, Icon, grad }: { href: string; label: string; sub: string; Icon: (p: { className?: string }) => React.JSX.Element; grad: string }) {
  return (
    <Link
      href={href}
      className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl p-2 text-center shadow-sm bg-gradient-to-br ${grad} text-white active:opacity-90`}
    >
      <Icon className="h-8 w-8" />
      <span className="text-sm font-bold leading-tight">{label}</span>
      <span className="text-[11px] leading-tight opacity-90">{sub}</span>
    </Link>
  );
}

const TILE_TONES = [
  "bg-orange-50 dark:bg-orange-950/30 [--v:var(--color-orange-600)]",
  "bg-emerald-50 dark:bg-emerald-950/30 [--v:var(--color-emerald-600)]",
  "bg-sky-50 dark:bg-sky-950/30 [--v:var(--color-sky-600)]",
  "bg-violet-50 dark:bg-violet-950/30 [--v:var(--color-violet-600)]",
  "bg-rose-50 dark:bg-rose-950/30 [--v:var(--color-rose-600)]",
  "bg-amber-50 dark:bg-amber-950/30 [--v:var(--color-amber-600)]",
] as const;

function Tile({ label, value, sub, tone = 0 }: { label: string; value: string; sub?: string; tone?: number }) {
  return (
    <div className={`rounded-xl p-3 ${TILE_TONES[tone % TILE_TONES.length]}`}>
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="text-xl font-bold tabular-nums text-[var(--v)]">{value}</p>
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
          {tiles.map((t, i) => (
            <Tile key={t.label} tone={i + 4} {...t} />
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
