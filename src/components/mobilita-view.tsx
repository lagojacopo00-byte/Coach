"use client";

import { useEffect, useRef, useState } from "react";
import { MOBILITY_ROUTINES, routineSeconds, schedule, TRANSITION_SECONDS, type MobilityRoutine, type MobilityStep } from "../domain/mobility";
import { btnPrimary, btnSecondary, Card, PageTitle } from "./ui";

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

const ROUTINE_COLOR: Record<string, string> = { anche: "border-l-violet-500", corsa: "border-l-emerald-500", mattina: "border-l-amber-500" };

export function MobilitaView() {
  const [open, setOpen] = useState<MobilityRoutine | undefined>();
  if (open) return <Routine r={open} onBack={() => setOpen(undefined)} />;
  return (
    <>
      <PageTitle sub="Anche, schiena e gambe: poco ma spesso">Mobilità</PageTitle>
      <ul className="space-y-3">
        {MOBILITY_ROUTINES.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => setOpen(r)} className={`w-full rounded-2xl border border-l-8 border-zinc-200 bg-white p-4 text-left dark:border-zinc-800 dark:bg-zinc-900 ${ROUTINE_COLOR[r.id] ?? ""}`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{Math.round(routineSeconds(r) / 60)} minuti · {r.steps.length} esercizi</p>
              <h2 className="text-lg font-bold">{r.name}</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">{r.when}</p>
              <div className="mt-2 flex gap-1">
                {r.steps.slice(0, 4).map((s, i) => <PoseImg key={i} pose={s.pose} frame={1} className="h-16 w-1/4" />)}
              </div>
            </button>
          </li>
        ))}
      </ul>
      <Card className="mt-4 text-sm">
        <p className="font-semibold">Quanto e quando</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-zinc-700 dark:text-zinc-300">
          <li><b>Dopo la corsa</b> (circa 10&apos;): dopo le easy del lunedì e del giovedì, quando sei caldo. Tenute da 40–60&quot;.</li>
          <li><b>Anche aperte</b> (circa 11&apos;): 2–3 sere a settimana, ad esempio mercoledì e sabato. È la routine che ti cambia di più.</li>
          <li><b>Sciogli tutto</b> (circa 12&apos;): prima dei pesi o al mattino. Meglio non fare tenute lunghe prima della soglia o del lungo: lì usa solo la parte dinamica.</li>
          <li>10–15&apos; bastano: conta farlo 3–4 volte a settimana, non farlo lungo una volta sola.</li>
        </ul>
      </Card>
      <p className="mt-3 text-sm text-zinc-500">Stira fino a sentire tensione, mai dolore. Respira lento. Se un dolore è puntiforme (su un punto preciso), fermati e senti un professionista.</p>
    </>
  );
}

function PoseImg({ pose, frame, className = "" }: { pose: string; frame: 0 | 1; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/mobility/${pose}/${frame}.jpg`} alt="" loading="lazy" className={`rounded-lg object-cover ${className}`} />;
}

/** Cronometro che non dipende dai re-render: conta dal momento di partenza, anche se la pagina resta in background. */
function useStopwatch() {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const startedAt = useRef(0);
  const base = useRef(0);
  const lock = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsed(base.current + (Date.now() - startedAt.current) / 1000), 250);
    return () => clearInterval(id);
  }, [running]);

  // Schermo acceso mentre il cronometro corre (dove il telefono lo permette).
  useEffect(() => {
    if (!running) return;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => { lock.current = l; }).catch(() => undefined);
    return () => { lock.current?.release().catch(() => undefined); lock.current = null; };
  }, [running]);

  return {
    elapsed,
    running,
    toggle() {
      if (running) {
        base.current += (Date.now() - startedAt.current) / 1000;
        setElapsed(base.current);
        setRunning(false);
      } else {
        startedAt.current = Date.now();
        setRunning(true);
      }
    },
    reset() {
      base.current = 0;
      setElapsed(0);
      setRunning(false);
    },
  };
}

function holdText(s: MobilityStep): string {
  if (s.dynamic) return `Movimento per ${s.seconds}"${s.perSide ? " per lato" : ""}`;
  return `Tieni ${s.seconds}"${s.perSide ? " per lato" : ""}`;
}

function Routine({ r, onBack }: { r: MobilityRoutine; onBack: () => void }) {
  const sw = useStopwatch();
  const segs = schedule(r);
  const total = segs.at(-1)?.to ?? 0;
  const t = sw.elapsed;
  // Segmento attuale: la tenuta in corso, oppure il tempo per metterti in posizione prima della prossima.
  const cur = segs.find((g) => t >= g.from && t < g.to);
  const next = segs.find((g) => g.from > t);
  const prep = !cur && next ? next : undefined;
  const target = cur ?? prep;
  const finished = t >= total;
  const step = target ? r.steps[target.stepIndex] : undefined;
  const left = cur ? Math.ceil(cur.to - t) : prep ? Math.ceil(prep.from - t) : 0;

  return (
    <>
      <div className="sticky top-0 z-10 -mx-4 border-b border-zinc-200 bg-white/95 px-4 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
        <div className="flex items-center gap-3">
          <p className="w-20 shrink-0 text-3xl font-bold tabular-nums" aria-live="off">{fmt(t)}</p>
          <div className="min-w-0 flex-1 text-sm leading-tight">
            {t === 0 && !sw.running ? (
              <p className="text-zinc-500">Totale {fmt(total)}. Avvia e scorri gli esercizi.</p>
            ) : finished ? (
              <p className="font-semibold text-emerald-700 dark:text-emerald-300">Finito. Bravo!</p>
            ) : step ? (
              <>
                <p className="truncate font-semibold">{prep ? "Preparati: " : ""}{step.name}{target?.side ? ` · lato ${target.side}` : ""}</p>
                <p className="text-zinc-500">{prep ? `parti tra ${left}"` : `ancora ${left}"`}</p>
              </>
            ) : null}
          </div>
          <button type="button" className={`${sw.running ? btnSecondary : btnPrimary} !min-h-11 shrink-0 px-4`} onClick={sw.toggle}>{sw.running ? "Pausa" : t > 0 ? "Riprendi" : "Avvia"}</button>
          {t > 0 && !sw.running ? <button type="button" className={`${btnSecondary} !min-h-11 shrink-0 px-3`} onClick={sw.reset} aria-label="Azzera">0</button> : null}
        </div>
      </div>

      <PageTitle sub={`${fmt(total)} in totale, con ${TRANSITION_SECONDS}" tra un esercizio e l'altro`}>{r.name}</PageTitle>
      <button type="button" className={`${btnSecondary} mb-3 w-full`} onClick={onBack}>Tutte le routine</button>
      <ol className="space-y-3">
        {r.steps.map((s, i) => {
          const mine = segs.filter((g) => g.stepIndex === i);
          const active = target?.stepIndex === i && !finished;
          return (
            <li key={i}>
              <Card className={active ? "ring-2 ring-orange-500" : ""}>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-bold">{i + 1}. {s.name}</h3>
                  <span className="shrink-0 text-sm font-semibold text-orange-600 dark:text-orange-400">{holdText(s)}</span>
                </div>
                <p className="text-xs text-zinc-500">
                  {mine.map((g) => `${fmt(g.from)}–${fmt(g.to)}${g.side ? ` (${g.side})` : ""}`).join(" · ")}
                </p>
                <div className="my-2 grid grid-cols-2 gap-1">
                  <PoseImg pose={s.pose} frame={0} className="aspect-[3/2] w-full" />
                  <PoseImg pose={s.pose} frame={1} className="aspect-[3/2] w-full" />
                </div>
                <p className="text-sm">{s.how}</p>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{s.tip}</p>
              </Card>
            </li>
          );
        })}
      </ol>
      <button type="button" className={`${btnPrimary} mt-3 w-full`} onClick={onBack}>Fatto</button>
      <p className="mt-3 text-xs text-zinc-500">Foto: free-exercise-db (pubblico dominio).</p>
    </>
  );
}
