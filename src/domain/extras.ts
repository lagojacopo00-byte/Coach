/** Extra del giorno, EMOM calisthenics, allenamenti personalizzati e % di tempo in Z2. Logica pura. */
import { hrZones } from "./zones";
import type { IsoDate, Run } from "./types";

/* ------------------------------------------------------------ extra del giorno */

export type ExtraKind = "gym" | "emom" | "custom";

/** Qualcosa in più (o in alternativa) a ciò che è previsto in un giorno: es. pesi + easy sul tapis roulant. */
export interface DayExtra {
  id: string;
  date: IsoDate;
  kind: ExtraKind;
  /** Per "gym": id della scheda (A/B). */
  workoutId?: string;
  /** Per "custom": nome libero (es. "Nuotata in piscina"). */
  label?: string;
}

export const EXTRA_LABEL: Record<ExtraKind, string> = { gym: "Pesi", emom: "EMOM calisthenics", custom: "Altro" };

export function extraTitle(e: DayExtra, workoutName?: string): string {
  if (e.kind === "gym") return workoutName ?? "Pesi";
  if (e.kind === "custom") return e.label?.trim() || "Altro";
  return EXTRA_LABEL[e.kind];
}

export function addDayExtra(list: readonly DayExtra[], e: DayExtra): DayExtra[] {
  if (e.kind === "custom" && !e.label?.trim()) throw new RangeError("Dai un nome all'allenamento.");
  const dup = (x: DayExtra) => x.date === e.date && x.kind === e.kind && x.workoutId === e.workoutId && (x.label ?? "") === (e.label ?? "");
  return [...list.filter((x) => x.id !== e.id && !dup(x)), e].sort((a, b) => a.date.localeCompare(b.date));
}

export const removeDayExtra = (list: readonly DayExtra[], id: string): DayExtra[] => list.filter((x) => x.id !== id);

/* ------------------------------------------------------------ EMOM */

export interface EmomBlock {
  exercise: string;
  /** Ripetizioni per minuto. */
  reps: number;
}

export interface EmomLog {
  id: string;
  date: IsoDate;
  /** Minuti previsti (un giro al minuto). */
  minutes: number;
  blocks: EmomBlock[];
  /** Giri completati (≤ minutes). */
  roundsDone: number;
  notes?: string;
}

export const DEFAULT_EMOM: { minutes: number; blocks: EmomBlock[] } = {
  minutes: 15,
  blocks: [
    { exercise: "Trazioni prone esplosive al petto", reps: 2 },
    { exercise: "Flessioni", reps: 8 },
  ],
};

export function validateEmom(l: EmomLog): string | undefined {
  if (!Number.isInteger(l.minutes) || l.minutes < 1 || l.minutes > 60) return "Durata da 1 a 60 minuti.";
  if (l.blocks.length === 0) return "Aggiungi almeno un esercizio.";
  if (l.blocks.some((b) => !b.exercise.trim() || !Number.isInteger(b.reps) || b.reps < 1)) return "Ogni esercizio ha un nome e almeno 1 ripetizione.";
  if (!Number.isInteger(l.roundsDone) || l.roundsDone < 0 || l.roundsDone > l.minutes) return "I giri fatti vanno da 0 alla durata.";
  return undefined;
}

export function saveEmom(list: readonly EmomLog[], l: EmomLog): EmomLog[] {
  const err = validateEmom(l);
  if (err) throw new RangeError(err);
  return [...list.filter((x) => x.id !== l.id), l].sort((a, b) => a.date.localeCompare(b.date));
}

export const removeEmom = (list: readonly EmomLog[], id: string): EmomLog[] => list.filter((x) => x.id !== id);

/** Ripetizioni totali per esercizio. */
export function emomTotals(l: EmomLog): { exercise: string; reps: number }[] {
  return l.blocks.map((b) => ({ exercise: b.exercise, reps: b.reps * l.roundsDone }));
}

export const EMOM_MAX_MINUTES = 20;

/**
 * Prossimo EMOM: se hai chiuso tutti i giri, +2 minuti fino a 20; arrivato a 20, +1 ripetizione al primo esercizio
 * e si riparte da 15'. Altrimenti resti uguale. Senza storico: quello di partenza.
 */
export function suggestEmom(list: readonly EmomLog[]): { minutes: number; blocks: EmomBlock[]; why: string } {
  const last = list[list.length - 1];
  if (!last) return { ...DEFAULT_EMOM, why: "Si parte da qui." };
  const same = (why: string, minutes = last.minutes, blocks = last.blocks) => ({ minutes, blocks: blocks.map((b) => ({ ...b })), why });
  if (last.roundsDone < last.minutes) return same(`Ultima volta ${last.roundsDone}/${last.minutes} giri: riprova uguale.`);
  if (last.minutes < EMOM_MAX_MINUTES) {
    const m = Math.min(EMOM_MAX_MINUTES, last.minutes + 2);
    return same(`Hai chiuso tutti i giri: +${m - last.minutes} minuti (${m}').`, m);
  }
  const blocks = last.blocks.map((b, i) => (i === 0 ? { ...b, reps: b.reps + 1 } : b));
  return same(`Hai chiuso anche i ${last.minutes}': +1 ripetizione a "${blocks[0].exercise}" e si riparte da 15'.`, 15, blocks);
}

/* ------------------------------------------------------------ allenamenti personalizzati */

export interface CustomStat {
  label: string;
  value: string;
}

export interface CustomActivity {
  id: string;
  date: IsoDate;
  name: string;
  durationMin?: number;
  avgHr?: number;
  /** Dati liberi: "Vasche: 40", "Distanza: 1500 m"… */
  stats: CustomStat[];
  notes?: string;
}

export function validateCustom(a: CustomActivity): string | undefined {
  if (!a.name.trim()) return "Dai un nome all'allenamento.";
  if (a.durationMin !== undefined && !(a.durationMin > 0)) return "Durata non valida.";
  if (a.avgHr !== undefined && !(a.avgHr >= 30 && a.avgHr <= 230)) return "FC media non plausibile.";
  return undefined;
}

export function saveCustom(list: readonly CustomActivity[], a: CustomActivity): CustomActivity[] {
  const err = validateCustom(a);
  if (err) throw new RangeError(err);
  const clean: CustomActivity = { ...a, name: a.name.trim(), stats: a.stats.filter((s) => s.label.trim() && s.value.trim()) };
  return [...list.filter((x) => x.id !== a.id), clean].sort((x, y) => x.date.localeCompare(y.date));
}

export const removeCustom = (list: readonly CustomActivity[], id: string): CustomActivity[] => list.filter((x) => x.id !== id);

/* ------------------------------------------------------------ % tempo in Z2 */

export interface Zone2Share {
  /** 0–100, arrotondato. */
  pct: number;
  /** Quante corse con dato misurato (z2Pct inserito) e quante stimate dalla FC media. */
  measured: number;
  estimated: number;
}

/**
 * % del tempo di corsa in Z2 sulle corse date. Per ogni corsa vale il dato inserito (`z2Pct`, dal Garmin);
 * se manca si stima: tutta in Z2 se la FC media è nella fascia, altrimenti 0 (stima grossolana).
 * Senza dato né LTHR la corsa non conta. undefined se nessuna corsa è valutabile.
 */
export function zone2Share(runs: readonly Run[], lthr?: number): Zone2Share | undefined {
  const z2 = lthr ? hrZones(lthr).find((z) => z.id === "Z2") : undefined;
  let sec = 0;
  let inZ2 = 0;
  let measured = 0;
  let estimated = 0;
  for (const r of runs) {
    if (!(r.durationSec > 0)) continue;
    if (r.z2Pct !== undefined) {
      sec += r.durationSec;
      inZ2 += (r.durationSec * r.z2Pct) / 100;
      measured++;
    } else if (z2 && r.avgHr) {
      sec += r.durationSec;
      if (r.avgHr >= z2.min && r.avgHr <= (z2.max ?? Infinity)) inZ2 += r.durationSec;
      estimated++;
    }
  }
  if (sec === 0) return undefined;
  return { pct: Math.round((inZ2 / sec) * 100), measured, estimated };
}
