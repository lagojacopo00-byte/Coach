"use client";

import Link from "next/link";
import { useState } from "react";
import { updateState } from "../data/store";
import { shortDate } from "../domain/guidance";
import {
  addDayExtra,
  emomTotals,
  extraTitle,
  removeCustom,
  removeDayExtra,
  removeEmom,
  saveCustom,
  saveEmom,
  suggestEmom,
  type CustomActivity,
  type CustomStat,
  type DayExtra,
  type EmomBlock,
  type EmomLog,
} from "../domain/extras";
import { gymPlanOf, type AppState } from "../domain/state";
import type { IsoDate } from "../domain/types";
import { IconCheck } from "./icons";
import { btnPrimary, btnSecondary, Card, Field, inputCls, Section } from "./ui";

const smallDanger =
  "min-h-9 rounded-xl border border-red-300 bg-red-50 px-3 text-xs font-medium text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200";

/** Un extra è "fatto" se quel giorno c'è il log corrispondente. */
export function extraDone(state: AppState, e: DayExtra): boolean {
  if (e.kind === "gym") return state.gymLogs.some((l) => l.date === e.date && l.workoutId === e.workoutId);
  if (e.kind === "emom") return state.emomLogs.some((l) => l.date === e.date);
  return state.customActivities.some((a) => a.date === e.date && a.name.trim().toLowerCase() === (e.label ?? "").trim().toLowerCase());
}

export function extrasOn(state: AppState, date: IsoDate): DayExtra[] {
  return state.dayExtras.filter((e) => e.date === date);
}

/** Nella scheda del giorno: cosa c'è in più (pesi, EMOM, altro) e come aggiungerlo. */
export function DayExtrasBlock({ state, date }: { state: AppState; date: IsoDate }) {
  const plan = gymPlanOf(state);
  const list = extrasOn(state, date);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string>();
  const add = (e: Omit<DayExtra, "id" | "date">) => {
    try {
      updateState((s) => ({ ...s, dayExtras: addDayExtra(s.dayExtras, { id: crypto.randomUUID(), date, ...e }) }));
      setError(undefined);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore");
      return false;
    }
  };
  return (
    <div className="mt-4">
      {list.length > 0 ? (
        <ul className="mb-2 space-y-2">
          {list.map((e) => {
            const done = extraDone(state, e);
            const name = extraTitle(e, plan.find((w) => w.id === e.workoutId)?.name);
            return (
              <li key={e.id} className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white p-3 text-sm dark:border-zinc-800 dark:bg-zinc-900">
                <span className="flex items-center gap-2 font-medium">
                  {done ? <IconCheck className="h-4 w-4 text-emerald-600" /> : null}
                  {name}
                </span>
                <span className="flex gap-2">
                  <Link href="/palestra" className="min-h-9 rounded-xl border border-zinc-300 px-3 py-2 text-xs font-medium dark:border-zinc-700">{done ? "Rivedi" : "Apri"}</Link>
                  <button type="button" className={smallDanger} onClick={() => updateState((s) => ({ ...s, dayExtras: removeDayExtra(s.dayExtras, e.id) }))}>Togli</button>
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
      <Section title="Aggiungi a questo giorno" hint="pesi, EMOM, altro">
        <div className="flex flex-wrap gap-2">
          {plan.map((w) => (
            <button key={w.id} type="button" className={btnSecondary} onClick={() => add({ kind: "gym", workoutId: w.id })}>+ {w.name}</button>
          ))}
          <button type="button" className={btnSecondary} onClick={() => add({ kind: "emom" })}>+ EMOM calisthenics</button>
        </div>
        <div className="mt-3 flex gap-2">
          <input className={`${inputCls} flex-1`} placeholder="Altro: es. Nuotata in piscina" value={label} onChange={(e) => setLabel(e.target.value)} />
          <button type="button" className={btnSecondary} onClick={() => { if (add({ kind: "custom", label })) setLabel(""); }}>Aggiungi</button>
        </div>
        {error ? <p role="alert" className="mt-2 text-sm font-medium text-red-600">{error}</p> : null}
        <p className="mt-2 text-xs text-zinc-500">Si sommano a quello che è già in programma: ad esempio pesi + easy sul tapis roulant il lunedì.</p>
      </Section>
    </div>
  );
}

/** Extra previsti per oggi (non fatti): promemoria nella pagina Palestra. */
export function TodayExtras({ state, today }: { state: AppState; today: IsoDate }) {
  const plan = gymPlanOf(state);
  const todo = extrasOn(state, today).filter((e) => !extraDone(state, e));
  if (todo.length === 0) return null;
  return (
    <Card tone="accent" className="mb-3 !p-3 text-sm">
      <span className="font-semibold">In più oggi:</span> {todo.map((e) => extraTitle(e, plan.find((w) => w.id === e.workoutId)?.name)).join(", ")}
    </Card>
  );
}

/* ------------------------------------------------------------------ EMOM */

export function EmomSection({ state, today, open = false }: { state: AppState; today: IsoDate; open?: boolean }) {
  const sug = suggestEmom(state.emomLogs);
  const [editId, setEditId] = useState<string | undefined>();
  const [date, setDate] = useState(today);
  const [minutes, setMinutes] = useState(String(sug.minutes));
  const [blocks, setBlocks] = useState<{ exercise: string; reps: string }[]>(sug.blocks.map((b) => ({ exercise: b.exercise, reps: String(b.reps) })));
  const [rounds, setRounds] = useState(String(sug.minutes));
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const logs = [...state.emomLogs].reverse().slice(0, 8);
  const setBlock = (i: number, patch: Partial<{ exercise: string; reps: string }>) => setBlocks(blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)));

  function startEdit(l: EmomLog) {
    setEditId(l.id);
    setDate(l.date);
    setMinutes(String(l.minutes));
    setBlocks(l.blocks.map((b) => ({ exercise: b.exercise, reps: String(b.reps) })));
    setRounds(String(l.roundsDone));
    setNotes(l.notes ?? "");
    setSaved(false);
  }

  function save() {
    const parsed: EmomBlock[] = blocks.filter((b) => b.exercise.trim()).map((b) => ({ exercise: b.exercise.trim(), reps: Number(b.reps) }));
    try {
      updateState((s) => ({
        ...s,
        emomLogs: saveEmom(s.emomLogs, {
          id: editId ?? crypto.randomUUID(),
          date,
          minutes: Number(minutes),
          blocks: parsed,
          roundsDone: Number(rounds),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        }),
      }));
      setError(undefined);
      setSaved(true);
      setEditId(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    }
  }

  return (
    <Section title="EMOM calisthenics" hint={`${state.emomLogs.length} fatti`} open={open || editId !== undefined}>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">Ogni minuto fai le ripetizioni previste, il resto del minuto è recupero. Scegli tu gli esercizi (trazioni, flessioni, dip…).</p>
      <p className="mt-2 rounded-xl bg-orange-50 p-3 text-sm dark:bg-orange-950/40">Proposta: {sug.minutes}&apos; · {sug.blocks.map((b) => `${b.reps} ${b.exercise.toLowerCase()}`).join(" + ")}. {sug.why}</p>
      <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Minuti"><input inputMode="numeric" className={inputCls} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></Field>
        </div>
        {blocks.map((b, i) => (
          <div key={i} className="grid grid-cols-[1fr_5rem_auto] items-end gap-2">
            <Field label={i === 0 ? "Esercizio" : `Esercizio ${i + 1}`}><input className={inputCls} value={b.exercise} onChange={(e) => setBlock(i, { exercise: e.target.value })} /></Field>
            <Field label="Rip."><input inputMode="numeric" className={inputCls} value={b.reps} onChange={(e) => setBlock(i, { reps: e.target.value })} /></Field>
            <button type="button" aria-label="Togli esercizio" className={`${smallDanger} mb-0.5`} onClick={() => setBlocks(blocks.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button type="button" className={`${btnSecondary} w-full`} onClick={() => setBlocks([...blocks, { exercise: "", reps: "5" }])}>+ Esercizio</button>
        <Field label="Giri completati" hint="Uno per minuto: se hai chiuso tutto, quanti minuti.">
          <input inputMode="numeric" className={inputCls} value={rounds} onChange={(e) => setRounds(e.target.value)} />
        </Field>
        <Field label="Note"><input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        {error ? <p role="alert" className="text-sm font-medium text-red-600">{error}</p> : null}
        {saved ? <p className="text-sm font-medium text-emerald-700">Salvato nello storico.</p> : null}
        <button type="submit" className={`${btnPrimary} w-full`}>{editId ? "Aggiorna EMOM" : "Salva EMOM"}</button>
        {editId ? <button type="button" className={`${btnSecondary} w-full`} onClick={() => { setEditId(undefined); setSaved(false); }}>Annulla modifica</button> : null}
      </form>
      {logs.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {logs.map((l) => (
            <li key={l.id} className="rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-800">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{shortDate(l.date)} · {l.roundsDone}/{l.minutes} giri</p>
                  <p className="text-zinc-500">{emomTotals(l).map((t) => `${t.reps} ${t.exercise.toLowerCase()}`).join(" · ")}</p>
                  {l.notes ? <p className="italic">{l.notes}</p> : null}
                </div>
                <span className="flex shrink-0 gap-2">
                <button type="button" className="min-h-9 rounded-xl border border-zinc-300 px-3 text-xs font-medium dark:border-zinc-700" onClick={() => startEdit(l)}>Modifica</button>
                <button type="button" className={smallDanger} onClick={() => { if (window.confirm("Eliminare questo EMOM?")) updateState((s) => ({ ...s, emomLogs: removeEmom(s.emomLogs, l.id) })); }}>Elimina</button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </Section>
  );
}

/* ------------------------------------------------------------------ personalizzati */

export function CustomSection({ state, today }: { state: AppState; today: IsoDate }) {
  const [editId, setEditId] = useState<string | undefined>();
  const [date, setDate] = useState(today);
  const [name, setName] = useState("");
  const [dur, setDur] = useState("");
  const [hr, setHr] = useState("");
  const [stats, setStats] = useState<CustomStat[]>([{ label: "", value: "" }]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const logs = [...state.customActivities].reverse().slice(0, 10);
  const names = [...new Set(state.customActivities.map((a) => a.name))];
  const setStat = (i: number, patch: Partial<CustomStat>) => setStats(stats.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  function startEdit(a: CustomActivity) {
    setEditId(a.id);
    setDate(a.date);
    setName(a.name);
    setDur(a.durationMin !== undefined ? String(a.durationMin) : "");
    setHr(a.avgHr !== undefined ? String(a.avgHr) : "");
    setStats(a.stats.length > 0 ? a.stats.map((x) => ({ ...x })) : [{ label: "", value: "" }]);
    setNotes(a.notes ?? "");
    setSaved(false);
  }

  function save() {
    const durN = dur.trim() ? Number(dur.replace(",", ".")) : undefined;
    const hrN = hr.trim() ? Number(hr) : undefined;
    try {
      updateState((s) => ({
        ...s,
        customActivities: saveCustom(s.customActivities, {
          id: editId ?? crypto.randomUUID(),
          date,
          name,
          ...(durN !== undefined ? { durationMin: durN } : {}),
          ...(hrN !== undefined ? { avgHr: hrN } : {}),
          stats,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        }),
      }));
      setError(undefined);
      setSaved(true);
      setEditId(undefined);
      setName(""); setDur(""); setHr(""); setNotes(""); setStats([{ label: "", value: "" }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    }
  }

  return (
    <Section title="Allenamenti personalizzati" hint={`${state.customActivities.length} registrati`} open={editId !== undefined}>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">Nuoto, bici, yoga, camminata… dai un nome e scrivi i dati che vuoi (vasche, distanza, quello che ti serve).</p>
      <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Durata (min)"><input inputMode="decimal" className={inputCls} value={dur} onChange={(e) => setDur(e.target.value)} /></Field>
        </div>
        <Field label="Nome"><input className={inputCls} list="custom-names" placeholder="Nuotata in piscina" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <datalist id="custom-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
        <Field label="FC media"><input inputMode="numeric" placeholder="bpm, facoltativa" className={inputCls} value={hr} onChange={(e) => setHr(e.target.value)} /></Field>
        {stats.map((s, i) => (
          <div key={i} className="grid grid-cols-2 gap-2">
            <input className={inputCls} placeholder="Dato (es. Vasche)" value={s.label} onChange={(e) => setStat(i, { label: e.target.value })} />
            <input className={inputCls} placeholder="Valore (es. 40)" value={s.value} onChange={(e) => setStat(i, { value: e.target.value })} />
          </div>
        ))}
        <button type="button" className={`${btnSecondary} w-full`} onClick={() => setStats([...stats, { label: "", value: "" }])}>+ Dato</button>
        <Field label="Note"><input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        {error ? <p role="alert" className="text-sm font-medium text-red-600">{error}</p> : null}
        {saved ? <p className="text-sm font-medium text-emerald-700">Salvato nello storico.</p> : null}
        <button type="submit" className={`${btnPrimary} w-full`}>{editId ? "Aggiorna allenamento" : "Salva allenamento"}</button>
      </form>
      {logs.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {logs.map((a) => (
            <li key={a.id} className="rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-800">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{shortDate(a.date)} · {a.name}{a.durationMin ? ` · ${a.durationMin} min` : ""}{a.avgHr ? ` · ${a.avgHr} bpm` : ""}</p>
                  {a.stats.length > 0 ? <p className="text-zinc-500">{a.stats.map((s) => `${s.label}: ${s.value}`).join(" · ")}</p> : null}
                  {a.notes ? <p className="italic">{a.notes}</p> : null}
                </div>
                <span className="flex shrink-0 gap-2">
                <button type="button" className="min-h-9 rounded-xl border border-zinc-300 px-3 text-xs font-medium dark:border-zinc-700" onClick={() => startEdit(a)}>Modifica</button>
                <button type="button" className={smallDanger} onClick={() => { if (window.confirm("Eliminare questo allenamento?")) updateState((s) => ({ ...s, customActivities: removeCustom(s.customActivities, a.id) })); }}>Elimina</button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </Section>
  );
}

