"use client";

import Link from "next/link";
import { useState } from "react";
import { updateState } from "../data/store";
import { addDayExtra, type ExtraKind } from "../domain/extras";
import { allCheckIns, gymPlanOf, type AppState } from "../domain/state";
import type { IsoDate } from "../domain/types";
import { AddRunPanel } from "./add-run";
import { CheckInForm } from "./checkin-form";
import { btnPrimary, btnSecondary } from "./ui";

/**
 * "+ Aggiungi allenamento" nella scheda di un giorno: l'unico posto dove si aggiungono allenamenti.
 * Corsa (anche da Garmin/Strava), palestra A/B, EMOM, altro. Palestra, EMOM e altro compaiono anche nel giorno.
 */
export function AddWorkoutSection({ state, date, plannedWorkoutId }: { state: AppState; date: IsoDate; plannedWorkoutId?: string }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"menu" | "run" | "checkin">("menu");
  const plan = gymPlanOf(state);
  const link = (start: string) => `/palestra?start=${encodeURIComponent(start)}&date=${date}`;
  const remember = (kind: ExtraKind, workoutId?: string) => {
    // L'allenamento già in programma quel giorno non è un "in più".
    if (kind === "gym" && workoutId === plannedWorkoutId) return;
    updateState((s) => ({ ...s, dayExtras: addDayExtra(s.dayExtras, { id: crypto.randomUUID(), date, kind, ...(workoutId ? { workoutId } : {}), ...(kind === "custom" ? { label: "Altro" } : {}) }) }));
  };

  if (!open)
    return (
      <button
        type="button"
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-4 text-base font-semibold text-white shadow-sm active:opacity-90"
        onClick={() => setOpen(true)}
      >
        + Aggiungi allenamento
      </button>
    );

  return (
    <div className="mt-4 rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-semibold">Aggiungi allenamento</p>
        <button type="button" className="text-sm font-medium text-zinc-500" onClick={() => { setOpen(false); setView("menu"); }}>Chiudi</button>
      </div>
      {view === "checkin" ? (
        <div>
          <button type="button" className={`${btnSecondary} mb-3 w-full`} onClick={() => setView("menu")}>Indietro</button>
          <p className="mb-2 font-semibold">Gambe pesanti o dolore?</p>
          <CheckInForm today={date} current={allCheckIns(state).find((c) => c.date === date)} />
        </div>
      ) : view === "run" ? (
        <div>
          <button type="button" className={`${btnSecondary} mb-3 w-full`} onClick={() => setView("menu")}>Indietro</button>
          <AddRunPanel state={state} today={date} onSaved={() => { setOpen(false); setView("menu"); }} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2">
          <button type="button" className={btnPrimary} onClick={() => setView("run")}>Corsa</button>
          {plan.map((w) => (
            <Link key={w.id} href={link(w.id)} onClick={() => remember("gym", w.id)} className={btnSecondary}>{w.name}</Link>
          ))}
          <Link href={link("emom")} onClick={() => remember("emom")} className={btnSecondary}>EMOM calisthenics</Link>
          <Link href={link("custom")} onClick={() => remember("custom")} className={btnSecondary}>Altro (nuoto, bici, yoga…)</Link>
          <button type="button" className={`${btnSecondary} mt-2`} onClick={() => setView("checkin")}>Come stai? Gambe pesanti o dolore</button>
        </div>
      )}
    </div>
  );
}
