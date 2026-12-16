"use client";

import Link from "next/link";
import { useState } from "react";
import { allCheckIns, gymPlanOf, type AppState } from "../domain/state";
import type { IsoDate } from "../domain/types";
import { AddRunPanel } from "./add-run";
import { CheckInForm } from "./checkin-form";
import { Sheet } from "./sheet";
import { btnPrimary, btnSecondary } from "./ui";

/** L'unico posto dove si aggiungono allenamenti: corsa (anche da Garmin/Strava), palestra, EMOM, altro. */
export function AddWorkoutButton({ state, today }: { state: AppState; today: IsoDate }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"menu" | "run" | "checkin">("menu");
  const close = () => { setOpen(false); setView("menu"); };
  const plan = gymPlanOf(state);
  const link = (start: string) => `/palestra?start=${encodeURIComponent(start)}&date=${today}`;
  return (
    <>
      <button type="button" className={`${btnPrimary} mt-3 w-full`} onClick={() => setOpen(true)}>+ Aggiungi allenamento</button>
      {open ? (
        <Sheet title="Aggiungi allenamento" onClose={close}>
          {view === "checkin" ? (
            <div>
              <button type="button" className={`${btnSecondary} mb-3 w-full`} onClick={() => setView("menu")}>Indietro</button>
              <p className="mb-2 font-semibold">Gambe pesanti o dolore?</p>
              <CheckInForm today={today} current={allCheckIns(state).find((c) => c.date === today)} />
            </div>
          ) : view === "run" ? (
            <div>
              <button type="button" className={`${btnSecondary} mb-3 w-full`} onClick={() => setView("menu")}>Indietro</button>
              <AddRunPanel state={state} today={today} onSaved={close} />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              <button type="button" className={btnPrimary} onClick={() => setView("run")}>Corsa</button>
              {plan.map((w) => (
                <Link key={w.id} href={link(w.id)} className={btnSecondary}>{w.name}</Link>
              ))}
              <Link href={link("emom")} className={btnSecondary}>EMOM calisthenics</Link>
              <Link href={link("custom")} className={btnSecondary}>Altro (nuoto, bici, yoga…)</Link>
              <button type="button" className={`${btnSecondary} mt-2`} onClick={() => setView("checkin")}>Come stai? Gambe pesanti o dolore</button>
            </div>
          )}
        </Sheet>
      ) : null}
    </>
  );
}
