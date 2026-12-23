import { defaultGymPlan, draftToLog, validateGymLog, validateGymPlan, type GymDraft, type GymLog, type Workout } from "./gym";
import { applyRecalculation, estimateFromTwentyMin, recalcFromThresholdTest, thresholdInputFromFiveK, type FiveKTestInput, type Recalculation, type TwentyMinInput, type ThresholdTestInput } from "./rules";
import { defaultProfile, type OnboardingInput } from "./profile";
import { attachAddons, GYM_EASY_MAX, GYM_EASY_MIN, type GymEasy } from "./addon";
import type { CustomActivity, DayExtra, EmomLog } from "./extras";
import { applySwaps, whyNotMerge, whyNotSwap, type DaySwap } from "./moves";
import { PLAN_WEEKS } from "./plan.seed";
import { dateOfWeekday } from "./week";
import type { CheckIn, IsoDate, Profile, Run, Skip, Weekday } from "./types";

export const STATE_VERSION = 1;

export interface ThresholdTestRecord extends ThresholdTestInput {
  date: IsoDate;
  /** Come è stato fatto: test da 30' o 5 km (se manca, 30'). */
  method?: "30min" | "5k" | "20min";
  /** Solo per il 5 km: tempo e FC media come inseriti. */
  fiveKTimeSec?: number;
  fiveKAvgHr?: number;
  /** Solo per il 20': come inserito, con l'affidabilità stimata. */
  twentyMin?: { avgHr: number; paceSecPerKm: number; elevationGainM?: number; reliability: "alta" | "bassa" };
}

export interface HalfRecord {
  date: IsoDate;
  timeSec: number;
}

/** Tutto ciò che l'app salva. Il piano base NON è qui: vive nel seed. */
export interface AppState {
  version: number;
  profile: Profile;
  runs: Run[];
  checkIns: CheckIn[];
  /** Sedute segnate come non fatte. */
  skips: Skip[];
  /** Id degli elementi spuntati nella checklist. */
  checklistDone: string[];
  /** Km settimanali delle ultime 4 settimane (onboarding), base per R1 prima dei log. */
  baselineWeeklyKm?: number;
  onboarding?: OnboardingInput;
  onboardingDone: boolean;
  thresholdTests: ThresholdTestRecord[];
  halfResult?: HalfRecord;
  /** R3: data fino alla quale una valutazione professionale ha dato il via libera a riprendere. */
  runClearedOn?: IsoDate;
  /** Se true, la easy facoltativa del venerdì (R8) è disattivata. */
  extraEasyOff?: boolean;
  /** Scheda di palestra personalizzata; assente = quella di partenza. */
  gymPlan?: Workout[];
  gymLogs: GymLog[];
  /** Giorni spostati dall'utente (scambi di due giorni nella stessa settimana). */
  swaps: DaySwap[];
  /** Easy abbinate a un giorno di palestra (una per settimana). */
  gymEasies: GymEasy[];
  /** Allenamenti di palestra in corso: salvati a ogni modifica. */
  gymDrafts: GymDraft[];
  /** Cose in più (pesi, EMOM, altro) aggiunte a un giorno. */
  dayExtras: DayExtra[];
  emomLogs: EmomLog[];
  customActivities: CustomActivity[];
}

export function initialState(): AppState {
  return {
    version: STATE_VERSION,
    profile: defaultProfile(),
    runs: [],
    checkIns: [],
    skips: [],
    gymLogs: [],
    swaps: [],
    gymEasies: [],
    gymDrafts: [],
    dayExtras: [],
    emomLogs: [],
    customActivities: [],
    checklistDone: [],
    onboardingDone: false,
    thresholdTests: [],
  };
}

const byDate = <T extends { date: IsoDate }>(a: T, b: T) => a.date.localeCompare(b.date);

export function addRun(s: AppState, run: Run): AppState {
  // Km e tempo sono facoltativi (0 = non indicato): si può segnare "fatto" anche senza dati.
  if (!(run.km >= 0) || !(run.durationSec >= 0) || !Number.isFinite(run.km) || !Number.isFinite(run.durationSec))
    throw new RangeError("Km e tempo non possono essere negativi");
  if (run.pain < 0 || run.pain > 10) throw new RangeError("Il dolore va da 0 a 10");
  const runs = [...s.runs.filter((r) => r.id !== run.id), run].sort(byDate);
  // Una corsa registrata annulla un "non fatto" dello stesso giorno.
  return { ...s, runs, skips: s.skips.filter((k) => k.date !== run.date) };
}

export function removeRun(s: AppState, id: string): AppState {
  return { ...s, runs: s.runs.filter((r) => r.id !== id) };
}

/** Segna una seduta come non fatta. Non si può se quel giorno c'è già una corsa registrata. */
export function addSkip(s: AppState, skip: Skip): AppState {
  if (s.runs.some((r) => r.date === skip.date)) throw new RangeError("C'è già una corsa registrata in questa data");
  return { ...s, skips: [...s.skips.filter((k) => k.date !== skip.date), skip].sort(byDate) };
}

export function removeSkip(s: AppState, date: IsoDate): AppState {
  return { ...s, skips: s.skips.filter((k) => k.date !== date) };
}

/** Un check-in per giorno: l'ultimo sostituisce il precedente. */
export function addCheckIn(s: AppState, c: CheckIn): AppState {
  if (c.pain < 0 || c.pain > 10) throw new RangeError("Il dolore va da 0 a 10");
  return { ...s, checkIns: [...s.checkIns.filter((x) => x.date !== c.date), c].sort(byDate) };
}

export function toggleChecklist(s: AppState, id: string): AppState {
  const done = s.checklistDone.includes(id) ? s.checklistDone.filter((x) => x !== id) : [...s.checklistDone, id];
  return { ...s, checklistDone: done };
}

/** R5: registra il test di soglia e ricalcola LTHR e ritmi sul profilo. */
export function recordThresholdTest(
  s: AppState,
  t: ThresholdTestRecord,
): { state: AppState; recalculation: Recalculation } {
  const recalculation = recalcFromThresholdTest(t);
  return {
    recalculation,
    state: {
      ...s,
      profile: applyRecalculation(s.profile, recalculation),
      thresholdTests: [...s.thresholdTests.filter((x) => x.date !== t.date), t].sort(byDate),
    },
  };
}

/**
 * LTHR impostata a mano (es. la conosci dal Garmin o dagli allenamenti): sostituisce quella stimata dal test.
 * Il ritmo di soglia resta quello del test. Range plausibile 120–220 bpm.
 */
export function setLthr(s: AppState, lthr: number): AppState {
  if (!Number.isInteger(lthr) || lthr < 120 || lthr > 220) throw new RangeError("LTHR non plausibile (intero tra 120 e 220 bpm).");
  return { ...s, profile: { ...s.profile, lthr } };
}

/** Elimina un test (es. è andato male): il profilo torna ai valori dell'ultimo test rimasto, o senza zone se non ce ne sono. */
export function removeThresholdTest(s: AppState, date: IsoDate): AppState {
  const rest = s.thresholdTests.filter((x) => x.date !== date);
  if (rest.length === s.thresholdTests.length) return s;
  const last = rest[rest.length - 1];
  const profile = last
    ? applyRecalculation(s.profile, recalcFromThresholdTest(last))
    : (() => {
        const clean: Profile = { ...s.profile };
        delete clean.lthr;
        delete clean.thresholdPaceSecPerKm;
        return clean;
      })();
  return { ...s, profile, thresholdTests: rest };
}

/** R5 col test sui 5 km: stima soglia e LTHR da tempo e FC media, aggiorna profilo e storico. */
export function recordFiveKTest(
  s: AppState,
  t: FiveKTestInput & { date: IsoDate },
): { state: AppState; recalculation: Recalculation } {
  const input = thresholdInputFromFiveK(t);
  return recordThresholdTest(s, { date: t.date, ...input, method: "5k", fiveKTimeSec: t.timeSec, fiveKAvgHr: t.avgHr });
}

/** R5 col test da 20': stima soglia e LTHR correggendo per dislivello; con affidabilità bassa il test va confermato. */
export function recordTwentyMinTest(
  s: AppState,
  t: TwentyMinInput & { date: IsoDate },
): { state: AppState; recalculation: Recalculation; reliability: "alta" | "bassa"; notes: string[] } {
  const est = estimateFromTwentyMin(t);
  const { state, recalculation } = recordThresholdTest(s, {
    date: t.date,
    ...est.input,
    method: "20min",
    twentyMin: { avgHr: t.avgHr, paceSecPerKm: t.paceSecPerKm, ...(t.elevationGainM ? { elevationGainM: t.elevationGainM } : {}), reliability: est.reliability },
  });
  return { state, recalculation, reliability: est.reliability, notes: est.notes };
}

export function recordHalf(s: AppState, h: HalfRecord): AppState {
  if (!(h.timeSec > 0)) throw new RangeError("Tempo non valido");
  return { ...s, halfResult: h };
}

/** R3: via libera dopo valutazione professionale. */
export function clearRunStop(s: AppState, today: IsoDate): AppState {
  return { ...s, runClearedOn: today };
}

/** Check-in effettivi: quelli espliciti più i dati di dolore/gambe dei log di corsa. */
export function allCheckIns(s: AppState): CheckIn[] {
  const fromRuns: CheckIn[] = s.runs.map((r) => ({
    date: r.date,
    pain: r.pain,
    painLocation: r.painLocation,
    painType: r.painType,
    heavyLegs: r.heavyLegs,
  }));
  // Per lo stesso giorno vale il dato peggiore: non si nasconde un dolore.
  const merged = new Map<IsoDate, CheckIn>();
  for (const c of [...fromRuns, ...s.checkIns]) {
    const prev = merged.get(c.date);
    merged.set(c.date, prev ? worst(prev, c) : c);
  }
  return [...merged.values()].sort(byDate);
}

function worst(a: CheckIn, b: CheckIn): CheckIn {
  const hi = a.pain >= b.pain ? a : b;
  const point = [a, b].find((c) => c.painLocation === "tibia" && c.painType === "puntiforme" && c.pain >= 1);
  return {
    ...hi,
    ...(point ? { painLocation: point.painLocation, painType: point.painType, pain: Math.max(hi.pain, point.pain) } : {}),
    heavyLegs: a.heavyLegs === true || b.heavyLegs === true,
  };
}

/** Validazione di uno stato letto dallo storage o da un backup: scarta ciò che non è riconoscibile. */
export function parseState(raw: unknown): AppState | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const o = raw as Partial<AppState>;
  if (o.version !== STATE_VERSION) return undefined;
  if (!o.profile || !Array.isArray(o.runs) || !Array.isArray(o.checkIns) || !Array.isArray(o.checklistDone)) return undefined;
  const base = initialState();
  return {
    ...base,
    ...o,
    profile: { ...base.profile, ...o.profile },
    thresholdTests: Array.isArray(o.thresholdTests) ? o.thresholdTests : [],
    skips: Array.isArray(o.skips) ? o.skips : [],
    gymLogs: Array.isArray(o.gymLogs) ? o.gymLogs : [],
    gymDrafts: Array.isArray(o.gymDrafts) ? o.gymDrafts : [],
    swaps: Array.isArray(o.swaps) ? o.swaps : [],
    gymEasies: Array.isArray(o.gymEasies) ? o.gymEasies : [],
    dayExtras: Array.isArray(o.dayExtras) ? o.dayExtras : [],
    emomLogs: Array.isArray(o.emomLogs) ? o.emomLogs : [],
    customActivities: Array.isArray(o.customActivities) ? o.customActivities : [],
    onboardingDone: o.onboardingDone === true,
  } as AppState;
}

export function applyOnboardingToState(s: AppState, i: OnboardingInput, profile: Profile): AppState {
  return { ...s, profile, onboarding: i, baselineWeeklyKm: i.weeklyKmLast4, onboardingDone: true };
}

/** Scheda in uso: quella personalizzata o quella di partenza. */
export function gymPlanOf(s: AppState): Workout[] {
  return s.gymPlan ?? defaultGymPlan();
}

export function setGymPlan(s: AppState, plan: Workout[]): AppState {
  const errors = validateGymPlan(plan);
  if (errors.length > 0) throw new RangeError(errors[0]);
  return { ...s, gymPlan: plan };
}

export function resetGymPlan(s: AppState): AppState {
  const { gymPlan: _unused, ...rest } = s;
  void _unused;
  return rest;
}

/** Un solo log per allenamento e giorno: salvare di nuovo lo sostituisce. */
export function saveGymLog(s: AppState, log: GymLog): AppState {
  const error = validateGymLog(log);
  if (error) throw new RangeError(error);
  const others = s.gymLogs.filter((l) => l.id !== log.id && !(l.date === log.date && l.workoutId === log.workoutId));
  // Se l'avevi segnata come non fatta e poi l'hai fatta, il "non fatto" cade.
  return { ...s, gymLogs: [...others, log].sort(byDate), skips: s.skips.filter((k) => k.date !== log.date) };
}

export function removeGymLog(s: AppState, id: string): AppState {
  return { ...s, gymLogs: s.gymLogs.filter((l) => l.id !== id) };
}

const sameDraft = (a: GymDraft, b: GymDraft) => a.date === b.date && a.workoutId === b.workoutId;

/**
 * Salva a ogni modifica: la bozza (tutto ciò che hai scritto, anche i pesi senza ripetizioni) e l'allenamento
 * (le serie con ripetizioni), così storico e progressione sono sempre aggiornati. Se togli tutte le ripetizioni
 * l'allenamento sparisce dallo storico.
 */
export function autosaveGym(s: AppState, draft: GymDraft, workout: Workout): AppState {
  const log = draftToLog(draft, workout);
  const dropOld = (l: GymLog) => !(l.date === draft.date && l.workoutId === draft.workoutId);
  const keepDrafts = s.gymDrafts.filter((d) => !sameDraft(d, draft) && d.date >= prunedBefore(draft.date));
  return {
    ...s,
    gymDrafts: [...keepDrafts, draft],
    gymLogs: log ? [...s.gymLogs.filter(dropOld), log].sort(byDate) : s.gymLogs.filter(dropOld),
  };
}

/** Le bozze più vecchie di 14 giorni non servono più. */
function prunedBefore(date: IsoDate): IsoDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) - 14 * 86_400_000).toISOString().slice(0, 10);
}

/** Un allenamento non ripreso entro la fine della giornata si chiude: la bozza sparisce, i dati restano nello storico. */
export function closeStaleDrafts(s: AppState, today: IsoDate): AppState {
  if (!s.gymDrafts.some((d) => d.date < today)) return s;
  return { ...s, gymDrafts: s.gymDrafts.filter((d) => d.date >= today) };
}

/** Chiudi l'allenamento: la bozza non serve più (i dati restano nello storico). */
export function finishGymDraft(s: AppState, date: IsoDate, workoutId: string): AppState {
  return { ...s, gymDrafts: s.gymDrafts.filter((d) => !(d.date === date && d.workoutId === workoutId)) };
}

/**
 * Sposta un giorno: scambia `a` e `b` nella settimana, anche giorni passati (es. il test saltato lunedì che fai oggi).
 * Mai giorni già fatti. Un "non fatto" sui due giorni cade: l'allenamento è stato rimesso in gioco.
 * Lancia RangeError con il motivo se non si può.
 */
export function moveDay(s: AppState, weekIndex: number, a: Weekday, b: Weekday, today: IsoDate): AppState {
  const base = PLAN_WEEKS[weekIndex];
  if (!base) throw new RangeError("Settimana non valida.");
  const current = applySwaps(base, s.swaps.filter((x) => x.weekIndex === weekIndex));
  const why = whyNotSwap({ week: current, today, runs: s.runs, gymLogs: s.gymLogs, skips: s.skips }, a, b);
  if (why) throw new RangeError(why);
  const dates = [dateOfWeekday(base, a), dateOfWeekday(base, b)];
  return { ...s, swaps: [...s.swaps, { weekIndex, a, b }], skips: s.skips.filter((k) => !dates.includes(k.date)) };
}

/**
 * Fa la easy di `a` lo stesso giorno della palestra di `b` (es. tapis roulant dopo i pesi): `a` diventa riposo,
 * `b` ha palestra + easy. La palestra può essere già fatta; la corsa di quel giorno diventa la easy.
 */
export function mergeDay(s: AppState, weekIndex: number, a: Weekday, b: Weekday): AppState {
  const base = PLAN_WEEKS[weekIndex];
  if (!base) throw new RangeError("Settimana non valida.");
  const current = applySwaps(attachAddons(base, s.gymEasies), s.swaps.filter((x) => x.weekIndex === weekIndex));
  const why = whyNotMerge({ week: current, today: "", runs: s.runs, gymLogs: s.gymLogs, skips: s.skips }, a, b);
  if (why) throw new RangeError(why);
  const dates = [dateOfWeekday(base, a), dateOfWeekday(base, b)];
  return { ...s, swaps: [...s.swaps, { weekIndex, a, b, merge: true }], skips: s.skips.filter((k) => !dates.includes(k.date)) };
}

/** Rimette la easy al suo giorno (annulla l'ultimo «stesso giorno» di quella settimana). */
export function undoMerge(s: AppState, weekIndex: number): AppState {
  const idx = s.swaps.map((x) => (x.weekIndex === weekIndex && x.merge ? 1 : 0)).lastIndexOf(1);
  return idx < 0 ? s : { ...s, swaps: s.swaps.filter((_, i) => i !== idx) };
}

/** Torna al piano base per quella settimana. */
export function resetWeekMoves(s: AppState, weekIndex: number): AppState {
  return { ...s, swaps: s.swaps.filter((x) => x.weekIndex !== weekIndex) };
}

/** Annulla l'ultimo spostamento di quella settimana. */
export function undoLastMove(s: AppState, weekIndex: number): AppState {
  const idx = s.swaps.map((x) => x.weekIndex).lastIndexOf(weekIndex);
  return idx < 0 ? s : { ...s, swaps: s.swaps.filter((_, i) => i !== idx) };
}

/**
 * Abbina una easy (tapis roulant) alla palestra del giorno `weekday` (giorno del piano base). Una per settimana:
 * se ce n'era già un'altra, la sostituisce. Solo su palestre di oggi o future, non ancora fatte.
 */
export function addGymEasy(s: AppState, weekIndex: number, weekday: Weekday, durationMin: number, today: IsoDate): AppState {
  const base = PLAN_WEEKS[weekIndex];
  if (!base) throw new RangeError("Settimana non valida.");
  if (!(Number.isInteger(durationMin) && durationMin >= GYM_EASY_MIN && durationMin <= GYM_EASY_MAX))
    throw new RangeError(`La easy dura tra ${GYM_EASY_MIN} e ${GYM_EASY_MAX} minuti.`);
  const moved = applySwaps(base, s.swaps.filter((x) => x.weekIndex === weekIndex));
  const session = moved.sessions.find((x) => (x.from ?? x.weekday) === weekday && x.kind === "gym");
  if (!session) throw new RangeError("La easy si abbina a un giorno di palestra.");
  const date = dateOfWeekday(base, session.weekday);
  if (date < today) throw new RangeError("Quel giorno è già passato.");
  if (s.gymLogs.some((l) => l.date === date) || s.runs.some((r) => r.date === date)) throw new RangeError("Quel giorno è già fatto.");
  return { ...s, gymEasies: [...s.gymEasies.filter((e) => e.weekIndex !== weekIndex), { weekIndex, weekday, durationMin }] };
}

export function removeGymEasy(s: AppState, weekIndex: number): AppState {
  return { ...s, gymEasies: s.gymEasies.filter((e) => e.weekIndex !== weekIndex) };
}
