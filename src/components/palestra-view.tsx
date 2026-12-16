"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { updateState } from "../data/store";
import { exerciseHistory, logVolume, type Workout } from "../domain/gym";
import { shortDate } from "../domain/guidance";
import type { CustomActivity, EmomLog } from "../domain/extras";
import { gymPlanOf, removeGymLog, type AppState } from "../domain/state";
import type { IsoDate } from "../domain/types";
import { CustomForm, CustomHistory, EmomForm, EmomHistory, TodayExtras } from "./extras-ui";
import { GymEditor } from "./gym-edit";
import { GymLogForm } from "./gym-log";
import { IconCheck } from "./icons";
import { btnPrimary, btnSecondary, Card, H2, inputCls, PageTitle } from "./ui";
import { WithCoach } from "./with-coach";

type Mode =
  | { type: "list" }
  | { type: "log"; workoutId: string; date: IsoDate }
  | { type: "emom"; date: IsoDate; editing?: EmomLog }
  | { type: "custom"; date: IsoDate; editing?: CustomActivity }
  | { type: "edit" };

export function PalestraView() {
  const q = useSearchParams();
  const start = q.get("start") ?? undefined;
  const date = q.get("date") ?? undefined;
  return <WithCoach>{({ state, today }) => <Content state={state} today={today} start={start} startDate={date} />}</WithCoach>;
}

/** Da Oggi si arriva con ?start=A (o B, o emom) e &date=: si apre subito l'allenamento scelto. */
function modeFromUrl(plan: Workout[], today: IsoDate, start?: string, raw?: string): Mode {
  const date = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : today;
  if (start === "emom") return { type: "emom", date };
  if (start === "custom") return { type: "custom", date };
  if (start && plan.some((w) => w.id === start)) return { type: "log", workoutId: start, date };
  return { type: "list" };
}

function Content({ state, today, start, startDate }: { state: AppState; today: IsoDate; start?: string; startDate?: string }) {
  const plan = gymPlanOf(state);
  const [mode, setMode] = useState<Mode>(() => modeFromUrl(plan, today, start, startDate));
  const [saved, setSaved] = useState(false);
  const back = () => {
    setMode({ type: "list" });
    if (window.location.search) window.history.replaceState(null, "", "/palestra");
  };

  if (mode.type === "edit") {
    return (
      <>
        <PageTitle sub="Nomi, ripetizioni e incrementi">Modifica scheda</PageTitle>
        <GymEditor plan={plan} onDone={back} />
      </>
    );
  }

  if (mode.type === "emom") {
    return (
      <>
        <PageTitle sub="Pull e push a ogni minuto">EMOM calisthenics</PageTitle>
        <button type="button" className={`${btnSecondary} mb-3 w-full`} onClick={back}>Indietro</button>
        <EmomForm state={state} today={mode.date} editing={mode.editing} onDone={() => { setSaved(true); back(); }} />
      </>
    );
  }

  if (mode.type === "custom") {
    return (
      <>
        <PageTitle sub="Nuoto, bici, yoga…">Allenamento personalizzato</PageTitle>
        <button type="button" className={`${btnSecondary} mb-3 w-full`} onClick={back}>Indietro</button>
        <CustomForm state={state} today={mode.date} editing={mode.editing} onDone={() => { setSaved(true); back(); }} />
      </>
    );
  }

  const workout = mode.type === "log" ? plan.find((w) => w.id === mode.workoutId) : undefined;
  if (mode.type === "log" && workout) {
    const date = mode.date;
    return (
      <>
        <PageTitle sub={workout.focus}>{workout.name}</PageTitle>
        <label className="mb-3 block">
          <span className="mb-1 block text-sm font-medium">Data</span>
          <input type="date" className={inputCls} value={date} onChange={(e) => setMode({ ...mode, date: e.target.value })} />
        </label>
        <GymLogForm key={`${workout.id}-${date}`} workout={workout} date={date} state={state} onDone={() => { setSaved(true); back(); }} onBack={back} />
      </>
    );
  }

  const logs = [...state.gymLogs].reverse().slice(0, 15);
  const drafts = state.gymDrafts.filter((d) => plan.some((w) => w.id === d.workoutId));
  return (
    <>
      {saved ? <Card tone="ok" className="mb-3 flex items-center gap-2 !p-3"><IconCheck className="h-5 w-5" /> Allenamento chiuso: è nello storico</Card> : null}

      <TodayExtras state={state} today={today} />
      {drafts.map((d) => (
        <Card key={`${d.date}-${d.workoutId}`} tone="accent" className="mb-3 flex items-center justify-between gap-2 !p-3 text-sm">
          <span>In corso: <b>{plan.find((w) => w.id === d.workoutId)?.name}</b> del {shortDate(d.date)}</span>
          <button type="button" className={btnPrimary} onClick={() => { setSaved(false); setMode({ type: "log", workoutId: d.workoutId, date: d.date }); }}>Riprendi</button>
        </Card>
      ))}

      <H2>Storico</H2>
      {logs.length === 0 ? (
        <Card>Ancora nessun allenamento registrato. Si aggiunge dalla pagina Oggi.</Card>
      ) : (
        <ul className="space-y-2">
          {logs.map((l) => (
            <li key={l.id} className="flex items-stretch gap-2">
              <button type="button" className="flex-1 rounded-xl border border-zinc-200 bg-white p-3 text-left text-sm active:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900" onClick={() => { setSaved(false); setMode({ type: "log", workoutId: l.workoutId, date: l.date }); }}>
                <span className="block font-medium">{shortDate(l.date)} · {plan.find((w) => w.id === l.workoutId)?.name ?? l.workoutId}</span>
                <span className="block text-zinc-500">{l.entries.length} esercizi · volume {Math.round(logVolume(l))} kg · tocca per vedere o modificare</span>
              </button>
              <button type="button" aria-label="Elimina" className="min-h-9 shrink-0 rounded-xl border border-red-300 bg-red-50 px-3 text-xs font-medium text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200" onClick={() => { if (window.confirm("Eliminare questo allenamento?")) updateState((st) => removeGymLog(st, l.id)); }}>Elimina</button>
            </li>
          ))}
        </ul>
      )}

      <H2>Progressi</H2>
      <Progress state={state} plan={plan} />

      <H2>Altri allenamenti</H2>
      <EmomHistory state={state} onEdit={(l) => { setSaved(false); setMode({ type: "emom", date: l.date, editing: l }); }} />
      <CustomHistory state={state} onEdit={(a) => { setSaved(false); setMode({ type: "custom", date: a.date, editing: a }); }} />
      <button type="button" className={`${btnSecondary} mt-3 w-full`} onClick={() => setMode({ type: "edit" })}>Modifica scheda</button>
    </>
  );
}

/** Peso massimo per esercizio: da dove sei partito e dove sei ora. */
function Progress({ state, plan }: { state: AppState; plan: Workout[] }) {
  const rows = plan
    .flatMap((w) => w.exercises)
    .map((e) => ({ e, h: exerciseHistory(state.gymLogs, e.id) }))
    .filter((x) => x.h.length > 0);
  if (rows.length === 0) return <Card>I progressi compaiono dopo il primo allenamento registrato.</Card>;
  return (
    <Card>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {rows.map(({ e, h }) => {
          const first = h[0];
          const lastP = h[h.length - 1];
          const diff = lastP.topWeightKg - first.topWeightKg;
          return (
            <li key={e.id} className="flex items-baseline justify-between gap-2 py-2 text-sm">
              <span className="font-medium">{e.name}</span>
              <span className="shrink-0 text-zinc-600 dark:text-zinc-400">
                {h.length === 1 ? `${lastP.topWeightKg} kg × ${lastP.repsAtTop}` : `${first.topWeightKg} → ${lastP.topWeightKg} kg (${diff >= 0 ? "+" : ""}${diff.toFixed(1).replace(".0", "")})`}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
