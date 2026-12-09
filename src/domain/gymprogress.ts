import { recentIllness, stopStatus } from "./coach";
import { effectiveSets, lastSets, suggestNext, type Exercise, type GymLog, type GymSet, type GymWeekContext } from "./gym";
import { allCheckIns, type AppState } from "./state";
import type { IsoDate } from "./types";
import { addDays, weekForDate } from "./week";

/**
 * Proposta per la prossima seduta di un esercizio: serie × ripetizioni a un peso.
 * Sale a onde (più peso, meno ripetizioni, una serie in più) ma solo se la fatica della corsa lo permette;
 * in scarico il carico scende di circa il 10%. Logica pura e deterministica.
 */

/** Serie massime per gli esercizi in cui il volume cresce con la progressione (id esercizio → tetto). */
export const DEFAULT_MAX_SETS: Record<string, number> = { squat: 5, rdl: 5, bulgari: 4, military: 5 };

/** Quanto scende il carico nella settimana di scarico. */
export const DELOAD_LOAD_FACTOR = 0.9;

export const maxSetsOf = (e: Exercise): number | undefined => e.maxSets ?? DEFAULT_MAX_SETS[e.id];

export type FatigueLevel = "ok" | "moderate" | "high";

export interface LegsFatigue {
  level: FatigueLevel;
  reasons: string[];
  /** Malattia recente: niente aumenti di carico su nessun esercizio. */
  illness?: boolean;
}

const HEAVY_WINDOW_DAYS = 14;
/** Dal lungo in poi le gambe restano cariche: due giorni. */
const LONG_RUN_KM = 20;
const LONG_RUN_DAYS = 2;

/** Fatica accumulata con la corsa, letta dai check-in, dai log e dai km: decide se le gambe possono salire. */
export function legsFatigue(state: AppState, date: IsoDate): LegsFatigue {
  const from = addDays(date, -HEAVY_WINDOW_DAYS);
  const recent = allCheckIns(state).filter((c) => c.date >= from && c.date <= date);
  const high: string[] = [];
  const moderate: string[] = [];

  if (stopStatus(state).active) high.push("stop per dolore alla tibia: niente aumenti");
  if (recent.some((c) => (c.painLocation === "tibia" || c.painLocation === "polpaccio") && c.pain >= 3))
    high.push("dolore a tibie o polpacci nelle ultime 2 settimane");
  const heavyDays = recent.filter((c) => c.heavyLegs).length;
  if (heavyDays >= 2) high.push("gambe pesanti più volte nelle ultime 2 settimane");
  else if (heavyDays === 1) moderate.push("gambe pesanti nelle ultime 2 settimane");

  const km = (a: IsoDate, b: IsoDate) => state.runs.filter((r) => r.date >= a && r.date <= b).reduce((sum, r) => sum + r.km, 0);
  const last7 = km(addDays(date, -7), addDays(date, -1));
  const prev7 = km(addDays(date, -14), addDays(date, -8));
  if (prev7 > 0 && last7 > prev7 * 1.1) moderate.push("km di corsa in crescita rapida rispetto alla settimana prima");
  if (state.runs.some((r) => r.km >= LONG_RUN_KM && r.date >= addDays(date, -LONG_RUN_DAYS) && r.date < date))
    moderate.push("lungo di pochi giorni fa");

  const illness = recentIllness(state, date) !== undefined;
  if (illness) high.push("malattia recente: si riparte piano");

  if (high.length > 0) return { level: "high", reasons: [...high, ...moderate], ...(illness ? { illness: true } : {}) };
  if (moderate.length > 0) return { level: "moderate", reasons: moderate };
  return { level: "ok", reasons: [] };
}

export type PrescriptionKind = "first" | "increase" | "repeat" | "hold" | "deload";

export interface Prescription {
  kind: PrescriptionKind;
  sets: number;
  /** Ripetizioni da cercare per serie. */
  reps: number;
  /** Undefined alla prima volta. */
  weightKg?: number;
  text: string;
  /** Perché la proposta è prudente (fatica, scarico, tapering…). */
  reasons: string[];
}

const fmtKg = (n: number): string => `${Number.isInteger(n) ? n : n.toFixed(1).replace(".", ",")} kg`;
const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Ultima volta in una settimana NON di scarico: dopo lo scarico si riparte dal carico vero, non da quello leggero. */
export function lastWorkingSets(logs: readonly GymLog[], exerciseId: string, before: IsoDate): GymSet[] | undefined {
  const normal = logs.filter((l) => !weekForDate(l.date)?.deload);
  return lastSets(normal, exerciseId, before)?.sets;
}

/** Carico di scarico: circa −10%, arrotondato al disco più piccolo, sempre sotto il carico pieno. */
export function deloadWeight(work: number, incrementKg: number): number {
  if (work <= 0) return 0;
  const step = incrementKg > 0 ? Math.min(incrementKg, 2.5) : 1;
  let w = Math.round((work * DELOAD_LOAD_FACTOR) / step) * step;
  if (w >= work) w = work - step;
  return Math.max(0, round2(w));
}

export function prescribe(ex: Exercise, ctx: GymWeekContext, fatigue: LegsFatigue, logs: readonly GymLog[], date: IsoDate): Prescription {
  const base = lastWorkingSets(logs, ex.id, date);
  const plain = effectiveSets(ex, { ...ctx, deload: false, taper: false, hardQuality: false });
  const reasons: string[] = [];
  if (!base || base.length === 0) {
    const sets = effectiveSets(ex, ctx);
    return { kind: "first", sets, reps: ex.repMin, text: `Prima volta: ${sets} × ${ex.repMin === ex.repMax ? ex.repMin : `${ex.repMin}–${ex.repMax}`}. Scegli un peso con cui chiudi tutte le serie lasciando 2 ripetizioni di riserva.`, reasons };
  }

  const work = Math.max(...base.map((s) => s.weightKg));
  const topReps = Math.max(...base.filter((s) => s.weightKg === work).map((s) => s.reps));
  const cap = maxSetsOf(ex);
  const lastCount = base.length;
  const legs = ex.group === "gambe";
  const sug = suggestNext(ex, base);
  const completed = sug !== undefined && sug.kind !== "repeat";
  // Serie "di partenza" della prossima volta: con il volume a onde si parte da quelle dell'ultima volta.
  const startSets = cap ? Math.max(lastCount, plain) : plain;

  // Scarico: meno carico e una serie in meno, stesse ripetizioni.
  if (ctx.deload) {
    const w = deloadWeight(work, ex.incrementKg);
    const sets = cap ? Math.max(1, startSets - 1) : effectiveSets(ex, ctx);
    return {
      kind: "deload",
      sets,
      reps: Math.min(ex.repMax, Math.max(ex.repMin, topReps)),
      weightKg: w,
      text: `Scarico: ${sets} × ${Math.min(ex.repMax, Math.max(ex.repMin, topReps))} a ${fmtKg(w)} (circa −10%, una serie in meno).`,
      reasons: ["settimana di scarico"],
    };
  }

  // Cosa blocca gli aumenti sulle gambe.
  let blockIncrease = false;
  let blockSetGrowth = false;
  if (legs || ex.id === "squat") {
    if (ctx.taper) { blockIncrease = true; reasons.push("ultime settimane prima della gara: le gambe non salgono"); }
    if (ctx.hardQuality && ex.id === "squat") { blockIncrease = true; reasons.push("qualità dura il martedì: squat leggero"); }
    if (fatigue.level === "high") { blockIncrease = true; blockSetGrowth = true; reasons.push(...fatigue.reasons); }
    if (fatigue.level === "moderate") { blockSetGrowth = true; reasons.push(...fatigue.reasons); }
  }
  if (fatigue.illness) {
    blockIncrease = true;
    blockSetGrowth = true;
    if (!reasons.includes("malattia recente: si riparte piano")) reasons.push("malattia recente: si riparte piano");
  }
  if (!ctx.consistent) blockSetGrowth = true;

  // Serie finali di questa settimana (taper e qualità dura le riducono come prima).
  const modified = (n: number): number => {
    let s = n;
    if (ctx.hardQuality && ex.id === "squat") s = Math.min(s, 2);
    if (ctx.taper && legs) s = Math.ceil(s / 2);
    return Math.max(1, s);
  };

  if (completed && !blockIncrease && sug?.kind === "increase") {
    const grow = cap !== undefined && !blockSetGrowth && startSets < cap;
    const sets = modified(grow ? startSets + 1 : startSets);
    const w = sug.weightKg;
    const why = grow ? "sali di carico e aggiungi una serie" : cap && !blockSetGrowth ? "sali di carico, serie al massimo" : cap ? "sali di carico (le serie restano uguali)" : "sali di carico";
    return { kind: "increase", sets: cap ? sets : effectiveSets(ex, ctx), reps: ex.repMin, weightKg: w, text: `Proposta: ${cap ? sets : effectiveSets(ex, ctx)} × ${ex.repMin} a ${fmtKg(w)} (${why}).`, reasons };
  }
  if (completed && !blockIncrease && sug?.kind === "hold") {
    const sets = cap ? modified(startSets) : effectiveSets(ex, ctx);
    return { kind: "hold", sets, reps: ex.repMax, weightKg: work, text: sug.text, reasons };
  }
  if (completed && blockIncrease) {
    const sets = cap ? modified(startSets) : effectiveSets(ex, ctx);
    return { kind: "hold", sets, reps: ex.repMax, weightKg: work, text: `Tieni ${fmtKg(work)}: ${sets} × ${ex.repMax}. Oggi non si sale.`, reasons };
  }
  const sets = cap ? modified(startSets) : effectiveSets(ex, ctx);
  return {
    kind: "repeat",
    sets,
    reps: ex.repMax,
    weightKg: work,
    text: `Stesso peso: ${sets} × ${ex.repMax} a ${fmtKg(work)}. Punta a ${ex.repMax} ripetizioni su tutte le serie.`,
    reasons,
  };
}
