"use client";

import { useState } from "react";
import { updateState } from "../data/store";
import { illnessAdvice, markSick } from "../domain/coach";
import { shortDate } from "../domain/guidance";
import { clearFutureSick, type AppState } from "../domain/state";
import type { IsoDate } from "../domain/types";
import { AdviceList, btnPrimary, btnSecondary } from "./ui";

const CHOICES = [1, 2, 3, 5, 7] as const;

/** "Sto male": segna come non fatti gli allenamenti dei prossimi giorni, senza toccare i km del programma. */
export function SickPanel({ state, today }: { state: AppState; today: IsoDate }) {
  const [msg, setMsg] = useState<string>();
  const advice = illnessAdvice(state, today);
  const marked = state.skips.filter((k) => k.reason === "malattia" && k.date >= today).map((k) => k.date);

  function mark(days: number) {
    let n = 0;
    updateState((s) => {
      const r = markSick(s, today, days);
      n = r.skipped.length;
      return r.state;
    });
    setMsg(n > 0 ? `Segnati ${n} allenamenti come non fatti (malattia). Il programma e i suoi km restano quelli di partenza.` : "Nessun allenamento da saltare in quei giorni (riposo o già fatti).");
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">Se stai male, togli gli allenamenti: gli altri giorni restano come sono e quelli saltati non si recuperano. Quanti giorni da oggi?</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Giorni di malattia">
        {CHOICES.map((d) => (
          <button key={d} type="button" className={`${btnSecondary} min-w-14 flex-1`} onClick={() => mark(d)}>{d} {d === 1 ? "giorno" : "giorni"}</button>
        ))}
      </div>
      {msg ? <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40">{msg}</p> : null}
      {marked.length > 0 ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/40">
          <p>Segnati come malattia: {marked.map(shortDate).join(", ")}.</p>
          <button type="button" className={`${btnPrimary} mt-2 w-full`} onClick={() => { updateState((s) => clearFutureSick(s, today)); setMsg("Fatto: rimessi gli allenamenti da oggi."); }}>Sto meglio: rimetti gli allenamenti</button>
        </div>
      ) : null}
      {advice ? <AdviceList advices={[advice]} /> : null}
      <p className="text-xs text-zinc-500">Per cambiare un solo giorno apri l&apos;allenamento: puoi segnarlo non fatto o spostarlo.</p>
    </div>
  );
}
