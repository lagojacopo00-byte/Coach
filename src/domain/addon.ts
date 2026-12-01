import type { Week, Weekday } from "./types";

/**
 * Easy abbinata a un giorno di palestra (es. sul tapis roulant della palestra): una corsa in più nella settimana,
 * scelta dall'utente. È un'aggiunta alla seduta di palestra e la segue se il giorno viene spostato.
 */
export interface GymEasy {
  weekIndex: number;
  /** Giorno della palestra nel piano base (prima di eventuali spostamenti). */
  weekday: Weekday;
  durationMin: number;
}

/** Durate proposte (minuti). */
export const GYM_EASY_MINUTES = [20, 30, 40] as const;
export const GYM_EASY_MIN = 15;
export const GYM_EASY_MAX = 90;

/** Attacca l'easy alle sedute di palestra della settimana (per giorno del piano base). */
export function attachAddons(week: Week, easies: readonly GymEasy[]): Week {
  const mine = easies.filter((e) => e.weekIndex === week.index);
  if (mine.length === 0) return week;
  return {
    ...week,
    sessions: week.sessions.map((s) => {
      const e = mine.find((x) => x.weekday === s.weekday && s.kind === "gym");
      return e ? { ...s, easyAddon: { durationMin: e.durationMin } } : s;
    }),
  };
}
