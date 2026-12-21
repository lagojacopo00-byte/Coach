"use client";

import { useState } from "react";
import { formatDuration, formatPaceOrDash, parseDuration } from "../domain/guidance";
import { formatHms as hms } from "../domain/rules";
import { formatKmh, kmhToPace, marathonVsTarget, paceToKmh, parseKmh, RACE_DISTANCES, simulate, type RaceDistance, type SimInput, type SimRow } from "../domain/simulator";
import type { AppState } from "../domain/state";
import { TimeInput } from "./time-input";
import { Card, Field, inputCls, PageTitle } from "./ui";
import { WithCoach } from "./with-coach";

type Mode = "pace" | "time";

export function SimulatoreView() {
  return <WithCoach>{({ state }) => <Content state={state} />}</WithCoach>;
}

function Content({ state }: { state: AppState }) {
  const [mode, setMode] = useState<Mode>("pace");
  const [pace, setPace] = useState("5:41");
  const [dist, setDist] = useState<RaceDistance["id"]>("10k");
  const [time, setTime] = useState("");

  const input = parseInput(mode, pace, dist, time);
  const rows = input ? simulate(input) : undefined;

  // Scorciatoie dai tuoi dati.
  const lastFiveK = [...state.thresholdTests].reverse().find((t) => t.method === "5k" && t.fiveKTimeSec);
  const shortcuts: { label: string; apply: () => void }[] = [
    { label: "Ritmo maratona 5:41", apply: () => { setMode("pace"); setPace("5:41"); } },
    ...(state.profile.thresholdPaceSecPerKm
      ? [{ label: `Soglia ${formatPaceOrDash(state.profile.thresholdPaceSecPerKm)}`, apply: () => { setMode("pace"); setPace(formatDuration(state.profile.thresholdPaceSecPerKm!)); } }]
      : []),
    ...(lastFiveK?.fiveKTimeSec ? [{ label: `Il tuo 5 km ${formatDuration(lastFiveK.fiveKTimeSec)}`, apply: () => { setMode("time"); setDist("5k"); setTime(formatDuration(lastFiveK.fiveKTimeSec!)); } }] : []),
    ...(state.halfResult ? [{ label: `La tua mezza ${formatDuration(state.halfResult.timeSec)}`, apply: () => { setMode("time"); setDist("half"); setTime(formatDuration(state.halfResult!.timeSec)); } }] : []),
  ];

  return (
    <>
      <PageTitle sub="Quanto faresti sulle altre distanze">Simulatore</PageTitle>

      <Card>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800" role="group" aria-label="Cosa inserisci">
          {([["pace", "Ho un ritmo"], ["time", "Ho un tempo"]] as const).map(([m, label]) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`min-h-11 rounded-lg text-sm font-semibold ${mode === m ? "bg-white shadow dark:bg-zinc-700" : "text-zinc-500"}`}>{label}</button>
          ))}
        </div>

        {mode === "pace" ? (
          <div className="mt-3">
            <Field label="Ritmo al km">
              <TimeInput placeholder="0:00" value={pace} onChange={setPace} />
            </Field>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Distanza">
              <select className={inputCls} value={dist} onChange={(e) => setDist(e.target.value as RaceDistance["id"])}>
                {RACE_DISTANCES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </Field>
            <Field label="Tempo">
              <TimeInput placeholder="00:00" value={time} onChange={setTime} />
            </Field>
          </div>
        )}

        {shortcuts.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {shortcuts.map((s) => (
              <button key={s.label} type="button" onClick={s.apply} className="min-h-9 rounded-full border border-zinc-300 px-3 text-xs font-medium dark:border-zinc-700">{s.label}</button>
            ))}
          </div>
        ) : null}
      </Card>

      {rows ? <Results rows={rows} mode={mode} /> : <p className="mt-4 px-1 text-sm text-zinc-500">Inserisci {mode === "pace" ? "un ritmo (es. 5:41)" : "un tempo (es. 52:30)"} per vedere i tempi.</p>}

      <TreadmillConverter />
    </>
  );
}

/** Come sul tapis roulant: passo (min/km) ↔ velocità (km/h). Scrivi in uno dei due, l'altro si calcola. */
function TreadmillConverter() {
  const [pace, setPace] = useState("");
  const [kmh, setKmh] = useState("");
  const fromPace = (text: string) => {
    setPace(text);
    const p = parseDuration(text);
    setKmh(p && p >= 120 && p <= 1200 ? formatKmh(paceToKmh(p)) : "");
  };
  const fromKmh = (text: string) => {
    setKmh(text);
    const v = parseKmh(text);
    setPace(v ? formatDuration(Math.round(kmhToPace(v))) : "");
  };
  const speeds = Array.from({ length: 17 }, (_, i) => 8 + i * 0.5);
  return (
    <Card className="mt-3">
      <p className="mb-3 font-semibold">Passo ↔ velocità (tapis roulant)</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Passo (min/km)">
          <TimeInput placeholder="0:00" value={pace} onChange={fromPace} />
        </Field>
        <Field label="Velocità (km/h)">
          <input inputMode="decimal" autoComplete="off" className={inputCls} placeholder="0,0" value={kmh} onChange={(e) => fromKmh(e.target.value.replace(/[^\d.,]/g, ""))} />
        </Field>
      </div>
      <details className="group mt-3">
        <summary className="min-h-9 cursor-pointer list-none text-sm font-medium text-orange-600 dark:text-orange-400 [&::-webkit-details-marker]:hidden">Tabella velocità → passo</summary>
        <ul className="mt-2 grid grid-cols-3 gap-1.5 text-sm tabular-nums">
          {speeds.map((v) => (
            <li key={v} className="rounded-lg bg-zinc-100 px-2 py-1.5 text-center dark:bg-zinc-800">
              <span className="font-semibold">{formatKmh(v)}</span> <span className="text-zinc-500">→ {formatDuration(Math.round(kmhToPace(v)))}</span>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}

function parseInput(mode: Mode, pace: string, dist: RaceDistance["id"], time: string): SimInput | undefined {
  if (mode === "pace") {
    const p = parseDuration(pace);
    return p && p >= 120 && p <= 1200 ? { mode: "pace", paceSecPerKm: p } : undefined;
  }
  const t = parseDuration(time);
  const d = RACE_DISTANCES.find((x) => x.id === dist)!;
  return t ? { mode: "time", distanceKm: d.km, timeSec: t } : undefined;
}

function Results({ rows, mode }: { rows: SimRow[]; mode: Mode }) {
  const marathon = rows.find((r) => r.id === "marathon")!;
  const diff = marathonVsTarget(marathon.timeSec);
  const cautiousDiff = marathon.cautiousSec ? marathonVsTarget(marathon.cautiousSec) : undefined;
  const ahead = diff <= 0;
  return (
    <>
      <ul className="mt-4 space-y-2">
        {rows.map((r) => (
          <li key={r.id} className={`rounded-2xl border p-4 ${r.id === "marathon" ? "border-orange-500 bg-orange-50 dark:border-orange-700 dark:bg-orange-950/30" : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"}`}>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-semibold">{r.label}</p>
              <p className="text-3xl font-bold tabular-nums">{formatHms(r.timeSec)}</p>
            </div>
            <p className="text-sm text-zinc-500">{formatPaceOrDash(r.paceSecPerKm)}/km{r.cautiousSec ? ` · prudente ${formatHms(r.cautiousSec)} (${formatPaceOrDash(r.cautiousPaceSecPerKm)}/km)` : ""}</p>
          </li>
        ))}
      </ul>

      <Card tone={ahead ? "ok" : "default"} className="mt-3 text-sm">
        <p className="font-semibold">{ahead ? "Sotto le 4 ore" : "Sopra le 4 ore"}: {formatDelta(Math.abs(diff))} {ahead ? "di margine" : "di troppo"} in maratona.</p>
        {cautiousDiff !== undefined ? (
          <p className="mt-1 text-zinc-600 dark:text-zinc-400">Con la stima prudente: {cautiousDiff <= 0 ? `ancora sotto le 4 ore di ${formatDelta(-cautiousDiff)}` : `${formatDelta(cautiousDiff)} sopra le 4 ore`}.</p>
        ) : null}
      </Card>

      <p className="mt-3 px-1 text-xs text-zinc-500">
        {mode === "pace"
          ? "Ritmo costante su tutta la distanza: in pratica a fine maratona il calo c'è sempre, quindi parti piano."
          : "Stima con la formula di Riegel (esponente 1,06). Dalle distanze corte la maratona è ottimistica: la stima prudente conta il calo di chi ha pochi km lunghi nelle gambe. Servono tempi fatti a sforzo massimo, non in allenamento."}
      </p>
    </>
  );
}

/** Sotto l'ora: mm:ss; altrimenti h:mm:ss. */
function formatHms(sec: number): string {
  return sec < 3600 ? formatDuration(Math.round(sec)) : hms(sec);
}

function formatDelta(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m > 0 ? `${m}'${String(s).padStart(2, "0")}"` : `${s}"`;
}
