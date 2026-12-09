import { PLAN_WEEKS } from "./plan.seed";
import {
  bikeReplacement,
  easyReplacement,
  EXTRA_EASY_FROM_WEEK,
  EXTRA_EASY_MIN,
  extraEasySession,
  extraEasyStatus,
  gelAdvice,
  halfAdvice,
  HALF_DATE,
  missedSessionAdvice,
  shouldDowngradeQuality,
  tibiaPointPain,
  tibiaStopAdvice,
  weeklyCapAdvice,
} from "./rules";
import { addSkip, allCheckIns, type AppState } from "./state";
import { actualWeekKm, DEFAULT_EASY_PACE, isRunSession, plannedWeekKm, weekSummary } from "./summary";
import { easyPaceRange } from "./zones";
import { attachAddons } from "./addon";
import { applySwaps, type DaySwap } from "./moves";
import type { Adjustment, Advice, CheckIn, IsoDate, Profile, Week } from "./types";
import { addDays, dateOfWeekday, diffDays, weekForDate } from "./week";

/** Passo easy per le stime: punto medio del range easy se c'è il test di soglia, altrimenti il default. */
export function easyPaceOf(profile: Profile): number {
  if (!profile.thresholdPaceSecPerKm) return DEFAULT_EASY_PACE;
  const r = easyPaceRange(profile.thresholdPaceSecPerKm);
  return (r.fast + r.slow) / 2;
}

export interface StopStatus {
  active: boolean;
  /** Data della segnalazione di dolore puntiforme che ha fatto scattare R3. */
  since?: IsoDate;
}

/** R3: lo stop resta attivo finché non c'è un via libera registrato DOPO la segnalazione. */
export function stopStatus(state: AppState): StopStatus {
  const points = allCheckIns(state).filter(tibiaPointPain);
  if (points.length === 0) return { active: false };
  const since = points[points.length - 1].date;
  const cleared = state.runClearedOn !== undefined && state.runClearedOn > since;
  return cleared ? { active: false, since } : { active: true, since };
}

export interface EffectiveWeek {
  /** Settimana con gli override applicati (il seed resta intatto). */
  week: Week;
  adjustments: Adjustment[];
  /** Giorni spostati dall'utente in questa settimana. */
  moves: DaySwap[];
}

/** Applica gli override deterministici R3 (stop) e R2 (qualità → easy) a una settimana. */
/** Valuta R8 (easy facoltativa del venerdì) per una settimana, alla data `today`. */
export function extraEasyReport(base: Week, state: AppState, today: IsoDate): ReturnType<typeof extraEasyStatus> {
  const pace = easyPaceOf(state.profile);
  return extraEasyStatus({
    weekIndex: base.index,
    today,
    checkIns: allCheckIns(state),
    stopActive: stopStatus(state).active,
    plannedKm: plannedWeekKm(base, pace),
    baseKm: baseWeeklyKm(state, base),
    extraKm: (EXTRA_EASY_MIN * 60) / pace,
  });
}

/**
 * Applica gli override deterministici: R3 (stop), R2 (qualità → easy) e, se è data `today`,
 * R8 (easy facoltativa del venerdì). Senza `today` R8 non si applica.
 */
export function effectiveWeek(baseWeek: Week, state: AppState, today?: IsoDate): EffectiveWeek {
  // Prima gli spostamenti dell'utente, poi le regole del coach sul piano già spostato.
  // La easy abbinata alla palestra si attacca al giorno del piano base, così segue la palestra se la sposti.
  const withAddons = attachAddons(baseWeek, state.gymEasies);
  const moves = state.swaps.filter((x) => x.weekIndex === baseWeek.index);
  const base = moves.length > 0 ? applySwaps(withAddons, moves) : withAddons;
  const checkIns = allCheckIns(state);
  const checkInOn = (d: IsoDate): CheckIn | undefined => checkIns.find((c) => c.date === d);
  const stop = stopStatus(state);
  const adjustments: Adjustment[] = [];

  const extra =
    today !== undefined && base.index >= EXTRA_EASY_FROM_WEEK && state.extraEasyOff !== true
      ? extraEasyReport(base, state, today)
      : undefined;

  const sessions = base.sessions.map((session) => {
    const date = dateOfWeekday(base, session.weekday);
    const alreadyRun = state.runs.some((r) => r.date === date);
    if (extra?.eligible && session.kind === "rest" && session.weekday === "ven") {
      const replacement = extraEasySession(session.weekday);
      adjustments.push({
        rule: "R8",
        weekIndex: base.index,
        weekday: session.weekday,
        date,
        original: session,
        replacement,
        reason: "Easy facoltativa: nessun dolore a tibie/polpacci, gambe ok e carico entro il +10%.",
      });
      return replacement;
    }
    if (session.easyAddon && stop.active && stop.since !== undefined && date >= stop.since) {
      const { easyAddon: _easy, ...gymOnly } = session;
      void _easy;
      adjustments.push({
        rule: "R3",
        weekIndex: base.index,
        weekday: session.weekday,
        date,
        original: session,
        replacement: gymOnly,
        reason: "Dolore puntiforme sulla tibia: la easy in palestra salta, corsa sospesa fino a valutazione professionale.",
      });
      return gymOnly;
    }
    if (alreadyRun || !isRunSession(session)) return session;

    if (stop.active && stop.since !== undefined && date >= stop.since) {
      const replacement = bikeReplacement(session);
      adjustments.push({
        rule: "R3",
        weekIndex: base.index,
        weekday: session.weekday,
        date,
        original: session,
        replacement,
        reason: "Dolore puntiforme sulla tibia: corsa sospesa fino a valutazione professionale.",
      });
      return replacement;
    }

    if (shouldDowngradeQuality(session, checkInOn(date))) {
      const replacement = easyReplacement(session);
      adjustments.push({
        rule: "R2",
        weekIndex: base.index,
        weekday: session.weekday,
        date,
        original: session,
        replacement,
        reason: "Gambe pesanti o tibie doloranti: la qualità diventa un easy.",
      });
      return replacement;
    }
    return session;
  });

  return { week: { ...base, sessions }, adjustments, moves };
}

/** Km realmente fatti nell'ultima settimana normale (non di scarico) prima di `week`, con ripiego sulla base dell'onboarding. */
export function baseWeeklyKm(state: AppState, week: Week, weeks: readonly Week[] = PLAN_WEEKS): number | undefined {
  for (let i = week.index - 1; i >= 0; i--) {
    const w = weeks[i];
    if (w.deload) continue;
    const km = actualWeekKm(state.runs, w);
    if (km > 0) return km;
  }
  return state.baselineWeeklyKm && state.baselineWeeklyKm > 0 ? state.baselineWeeklyKm : undefined;
}

/** Messaggi del coach per una settimana (R1, R4, R6 e avvisi sui test). */
export function adviceForWeek(base: Week, state: AppState, today: IsoDate): Advice[] {
  const { week, adjustments: all } = effectiveWeek(base, state, today);
  const adjustments = all.filter((a) => a.rule !== "R8");
  const pace = easyPaceOf(state.profile);
  const out: Advice[] = [];

  // R3: un solo avviso per settimana (il banner globale spiega già il perché).
  const stopped = adjustments.filter((a) => a.rule === "R3");
  if (stopped.length > 0) {
    out.push({
      rule: "R3",
      level: "stop",
      title: `Corsa sospesa: ${stopped.map((a) => a.weekday.toUpperCase()).join(", ")} in bici`,
      message: "Le corse di questa settimana diventano bici Z2 finché non c'è una valutazione professionale.",
      seeProfessional: true,
    });
  }
  for (const a of adjustments.filter((x) => x.rule === "R2")) {
    out.push({
      rule: "R2",
      level: "warning",
      title: `${a.weekday.toUpperCase()}: qualità cambiata in easy`,
      message: `${a.reason} Nuova seduta: ${a.replacement.description}.`,
    });
  }

  const sum = weekSummary(week, state.runs, today, pace, state.skips);
  const missed = missedSessionAdvice(sum.statuses.filter((s) => s.state === "missed" || s.state === "skipped").map((s) => s.session));
  if (missed) out.push(missed);

  const base_ = baseWeeklyKm(state, week);
  if (base_ !== undefined) {
    const cap = weeklyCapAdvice(week, plannedWeekKm(week, pace), base_);
    if (cap) out.push(cap);
  }

  for (const s of week.sessions) {
    const gel = gelAdvice(s, pace);
    if (gel) out.push({ ...gel, title: `${s.weekday.toUpperCase()} · ${gel.title}` });
  }

  // Test/gara a gambe stanche: non si sostituiscono, si consiglia di spostarli.
  for (const s of week.sessions) {
    if (s.kind !== "threshold_test") continue;
    const c = allCheckIns(state).find((x) => x.date === dateOfWeekday(week, s.weekday));
    if (c && (c.heavyLegs || (c.painLocation === "tibia" && c.pain >= 3))) {
      out.push({
        rule: "R2",
        level: "warning",
        title: "Test 5 km: valuta di spostarlo",
        message: "Con gambe pesanti o tibie doloranti il test non è affidabile (serve riposo da 48h). Spostalo di 1–2 giorni.",
      });
    }
  }
  return out;
}

/** Giorni dopo l'ultima malattia segnata in cui il coach resta prudente (niente aumenti di carico, prima corsa easy). */
export const ILLNESS_CAUTION_DAYS = 7;

/** Data dell'ultimo giorno segnato "malattia" fino a oggi (o già programmato), se è recente. */
export function recentIllness(state: AppState, today: IsoDate): IsoDate | undefined {
  const from = addDays(today, -ILLNESS_CAUTION_DAYS);
  const days = state.skips.filter((k) => k.reason === "malattia" && k.date >= from).map((k) => k.date).sort();
  return days[days.length - 1];
}

/** R9: dopo una malattia si riparte piano. Il coach non è un medico: se i sintomi non passano, serve un professionista. */
export function illnessAdvice(state: AppState, today: IsoDate): Advice | undefined {
  if (!recentIllness(state, today)) return undefined;
  return {
    rule: "R9",
    level: "warning",
    title: "Dopo la malattia si riparte piano",
    message:
      "Finché hai febbre o sintomi forti (tosse profonda, dolori diffusi, fiatone anormale) non ti alleni: aspetta almeno 24 ore senza sintomi. La prima corsa dopo è easy a sensazione, senza ripetute né ritmi; se già a metà ti senti peggio, fermati. In palestra niente aumenti di carico per una settimana. Gli allenamenti saltati non si recuperano. Se i sintomi durano o tornano, senti il medico: il coach non è un medico.",
  };
}

/**
 * "Sto male": segna come non fatti (malattia) gli allenamenti dei prossimi `days` giorni, oggi compreso.
 * Salta solo ciò che non è già fatto né riposo. Ritorna le date segnate. I km previsti del programma non cambiano.
 */
export function markSick(state: AppState, today: IsoDate, days: number): { state: AppState; skipped: IsoDate[] } {
  if (!Number.isInteger(days) || days < 1 || days > 14) throw new RangeError("I giorni vanno da 1 a 14.");
  let next = state;
  const skipped: IsoDate[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const week = weekForDate(date);
    if (!week) continue;
    const session = effectiveWeek(week, next, today).week.sessions.find((x) => dateOfWeekday(week, x.weekday) === date);
    if (!session || session.kind === "rest") continue;
    if (next.runs.some((r) => r.date === date) || next.gymLogs.some((l) => l.date === date)) continue;
    next = addSkip(next, { date, reason: "malattia" });
    skipped.push(date);
  }
  return { state: next, skipped };
}

/** Messaggi non legati a una settimana: R3 attivo, R5 (test da fare/fatto), R7 (mezza). */
export function globalAdvice(state: AppState, today: IsoDate): Advice[] {
  const out: Advice[] = [];
  const stop = stopStatus(state);
  if (stop.active) out.push(tibiaStopAdvice());

  const testDay = "2026-12-07";
  if (state.thresholdTests.length === 0) {
    const d = diffDays(today, testDay);
    if (d >= 0 && d <= 7) {
      out.push({
        rule: "R5",
        level: "info",
        title: d === 0 ? "Oggi: test 5 km" : `Test 5 km tra ${d} giorni`,
        message: "Dopo il test inserisci tempo e FC media del 5 km: l'app stima soglia e zone e ricalcola i ritmi.",
      });
    } else if (d < 0) {
      out.push({
        rule: "R5",
        level: "warning",
        title: "Test 5 km da registrare",
        message: "Inserisci il risultato del test (Profilo → Test: 5 km oppure 20 minuti) per ricalcolare zone e ritmi.",
      });
    }
  }

  const ill = illnessAdvice(state, today);
  if (ill) out.push(ill);

  if (state.halfResult) out.push(halfAdvice(state.halfResult.timeSec));
  else if (today > HALF_DATE && weekForDate(today)) {
    out.push({
      rule: "R7",
      level: "info",
      title: "Mezza di prova da registrare",
      message: "Inserisci il tempo della mezza del 14/02 (Profilo): se è oltre 1:54 rivediamo il target.",
    });
  }
  return out;
}

/**
 * Avvisi (non blocchi) per una easy in palestra: dolore a tibie/polpacci, gambe pesanti, +10% dei km,
 * settimane di scarico/mezza/tapering. `seedWeek` è la settimana del piano base, senza la easy.
 */
export function easyAddonWarnings(seedWeek: Week, state: AppState, today: IsoDate, durationMin: number): string[] {
  const pace = easyPaceOf(state.profile);
  return extraEasyStatus({
    weekIndex: seedWeek.index,
    ignoreStartWeek: true,
    today,
    checkIns: allCheckIns(state),
    stopActive: stopStatus(state).active,
    plannedKm: plannedWeekKm(seedWeek, pace),
    baseKm: baseWeeklyKm(state, seedWeek),
    extraKm: (durationMin * 60) / pace,
  }).reasons;
}
