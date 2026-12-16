"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { updateState } from "../data/store";
import { exerciseHistory, logVolume, type Workout } from "../domain/gym";
import { shortDate } from "../domain/guidance";
import type { CustomActivity, EmomLog } from "../domain/extras";
import { closeStaleDrafts, gymPlanOf, removeGymLog, type AppState } from "../domain/state";
import type { IsoDate } from "../domain/types";
import { CustomForm, CustomHistory, EmomForm, EmomHistory, TodayExtras } from "./extras-ui";
import { GymEditor } from "./gym-edit";
import { GymLogForm } from "./gym-log";
import { IconCheck, IconDumbbell } from "./icons";
import { btnSecondary, Card, H2, inputCls, PageTitle, Pill } from "./ui";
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
  // Un allenamento non ripreso entro fine giornata si chiude (resta nello storico).
  useEffect(() => {
    if (state.gymDrafts.some((d) => d.date < today)) updateState((s) => closeStaleDrafts(s, today));
  }, [state.gymDrafts, today]);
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
  const drafts = state.gymDrafts.filter((d) => d.date >= today && plan.some((w) => w.id === d.workoutId));
  const weekAgo = new Date(Date.parse(`${today}T00:00:00Z`) - 6 * 86_400_000).toISOString().slice(0, 10);
  const recent = state.gymLogs.filter((l) => l.date >= weekAgo && l.date <= today);
  const weekVolume = recent.reduce((t, l) => t + logVolume(l), 0);
  return (
    <>
      <div className="mb-4 rounded-3xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 p-4 text-white shadow-sm">
        <div className="flex items-center gap-2 text-sm font-medium opacity-90"><IconDumbbell className="h-5 w-5" /> Palestra</div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Stat value={String(state.gymLogs.length)} label="allenamenti" />
          <Stat value={String(recent.length)} label="ultimi 7 gg" />
          <Stat value={weekVolume > 0 ? `${(weekVolume / 1000).toFixed(1).replace(".", ",")} t` : "–"} label="volume 7 gg" />
        </div>
      </div>

      {saved ? <Card tone="ok" className="mb-3 flex items-center gap-2 !p-3"><IconCheck className="h-5 w-5" /> Allenamento chiuso: è nello storico</Card> : null}

      <TodayExtras state={state} today={today} />
      {drafts.map((d) => (
        <Card key={`${d.date}-${d.workoutId}`} className="mb-3 flex items-center justify-between gap-2 !border-0 !bg-gradient-to-r from-orange-500 to-rose-500 !p-3 text-sm text-white">
          <span>In corso: <b>{plan.find((w) => w.id === d.workoutId)?.name}</b> del {shortDate(d.date)}</span>
          <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-4 py-2 font-semibold text-orange-600 active:bg-orange-50" onClick={() => { setSaved(false); setMode({ type: "log", workoutId: d.workoutId, date: d.date }); }}>Riprendi</button>
        </Card>
      ))}

      <H2>Storico</H2>
      {logs.length === 0 ? (
        <Card>Ancora nessun allenamento registrato. Si aggiunge dalla pagina Oggi.</Card>
      ) : (
        <ul className="space-y-2">
          {logs.map((l) => (
            <li key={l.id} className="flex items-stretch gap-2">
              <button type="button" className="flex flex-1 items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-3 text-left text-sm active:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900" onClick={() => { setSaved(false); setMode({ type: "log", workoutId: l.workoutId, date: l.date }); }}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-lg font-bold text-white">{l.workoutId}</span>
                <span className="min-w-0">
                  <span className="block font-medium">{shortDate(l.date)} · {plan.find((w) => w.id === l.workoutId)?.name ?? l.workoutId}</span>
                  <span className="block text-zinc-500">{l.entries.length} esercizi · {Math.round(logVolume(l))} kg · tocca per aprire</span>
                </span>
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

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-white/15 px-2 py-2">
      <div className="text-xl font-bold leading-tight">{value}</div>
      <div className="text-xs opacity-90">{label}</div>
    </div>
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
              <span className="flex shrink-0 items-center gap-2 text-zinc-600 dark:text-zinc-400">
                {h.length === 1 ? `${lastP.topWeightKg} kg × ${lastP.repsAtTop}` : `${first.topWeightKg} → ${lastP.topWeightKg} kg`}
                {h.length > 1 ? <Pill tone={diff > 0 ? "ok" : diff < 0 ? "warn" : "default"}>{diff >= 0 ? "+" : ""}{diff.toFixed(1).replace(".0", "")}</Pill> : null}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
