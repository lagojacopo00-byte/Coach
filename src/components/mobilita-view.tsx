"use client";

import { useState } from "react";
import { MOBILITY_ROUTINES, routineSeconds, stepSeconds, type MobilityRoutine } from "../domain/mobility";
import { btnPrimary, btnSecondary, Card, PageTitle } from "./ui";

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

export function MobilitaView() {
  const [open, setOpen] = useState<MobilityRoutine | undefined>();
  if (open) return <Routine r={open} onBack={() => setOpen(undefined)} />;
  return (
    <>
      <PageTitle sub="Anche, schiena e gambe: poco ma spesso">Mobilità</PageTitle>
      <ul className="space-y-3">
        {MOBILITY_ROUTINES.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => setOpen(r)} className="w-full rounded-2xl border border-zinc-200 bg-white p-4 text-left dark:border-zinc-800 dark:bg-zinc-900">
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
      <p className="mt-4 text-sm text-zinc-500">Stira fino a sentire tensione, mai dolore. Respira lento. Se un dolore è puntiforme (su un punto preciso), fermati e senti un professionista.</p>
    </>
  );
}

function PoseImg({ pose, frame, className = "" }: { pose: string; frame: 0 | 1; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/mobility/${pose}/${frame}.jpg`} alt="" loading="lazy" className={`rounded-lg object-cover ${className}`} />;
}

function Routine({ r, onBack }: { r: MobilityRoutine; onBack: () => void }) {
  return (
    <>
      <PageTitle sub={`${fmt(routineSeconds(r))} in totale`}>{r.name}</PageTitle>
      <button type="button" className={`${btnSecondary} mb-3 w-full`} onClick={onBack}>Tutte le routine</button>
      <ol className="space-y-3">
        {r.steps.map((s, i) => (
          <li key={i}>
            <Card>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-bold">{i + 1}. {s.name}</h3>
                <span className="shrink-0 text-sm text-zinc-500">{s.seconds}&quot;{s.perSide ? " per lato" : ""}</span>
              </div>
              <div className="my-2 grid grid-cols-2 gap-1">
                <PoseImg pose={s.pose} frame={0} className="aspect-[3/2] w-full" />
                <PoseImg pose={s.pose} frame={1} className="aspect-[3/2] w-full" />
              </div>
              <p className="text-sm">{s.how}</p>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{s.tip}</p>
              <p className="sr-only">{fmt(stepSeconds(s))}</p>
            </Card>
          </li>
        ))}
      </ol>
      <button type="button" className={`${btnPrimary} mt-3 w-full`} onClick={onBack}>Fatto</button>
      <p className="mt-3 text-xs text-zinc-500">Foto: free-exercise-db (pubblico dominio).</p>
    </>
  );
}
