/** Simulatore di tempi: da un ritmo o da un tempo su una distanza a 5 km, 10 km, mezza e maratona. Logica pura. */

export interface RaceDistance {
  id: "5k" | "10k" | "half" | "marathon";
  label: string;
  km: number;
}

export const RACE_DISTANCES: readonly RaceDistance[] = [
  { id: "5k", label: "5 km", km: 5 },
  { id: "10k", label: "10 km", km: 10 },
  { id: "half", label: "Mezza", km: 21.0975 },
  { id: "marathon", label: "Maratona", km: 42.195 },
];

/** Esponente di Riegel di base e quello "prudente" per le distanze lunghe. */
export const RIEGEL = 1.06;
export const RIEGEL_CAUTIOUS = 1.09;

export const TARGET_MARATHON_SEC = 4 * 3600;

export function riegel(fromKm: number, fromSec: number, toKm: number, exponent = RIEGEL): number {
  if (!(fromKm > 0) || !(fromSec > 0) || !(toKm > 0)) throw new RangeError("Distanza e tempo devono essere positivi");
  return fromSec * Math.pow(toKm / fromKm, exponent);
}

export type SimInput = { mode: "pace"; paceSecPerKm: number } | { mode: "time"; distanceKm: number; timeSec: number };

export interface SimRow {
  id: RaceDistance["id"];
  label: string;
  km: number;
  timeSec: number;
  paceSecPerKm: number;
  /** Stima prudente (solo mezza e maratona partendo da una distanza più corta). */
  cautiousSec?: number;
  cautiousPaceSecPerKm?: number;
}

export function simulate(input: SimInput): SimRow[] {
  if (input.mode === "pace" && !(input.paceSecPerKm > 0)) throw new RangeError("Ritmo non valido");
  return RACE_DISTANCES.map((d) => {
    if (input.mode === "pace") {
      const t = input.paceSecPerKm * d.km;
      return { id: d.id, label: d.label, km: d.km, timeSec: t, paceSecPerKm: input.paceSecPerKm };
    }
    const t = riegel(input.distanceKm, input.timeSec, d.km);
    const row: SimRow = { id: d.id, label: d.label, km: d.km, timeSec: t, paceSecPerKm: t / d.km };
    if (d.km >= 21 && d.km > input.distanceKm * 1.5) {
      const c = riegel(input.distanceKm, input.timeSec, d.km, RIEGEL_CAUTIOUS);
      row.cautiousSec = c;
      row.cautiousPaceSecPerKm = c / d.km;
    }
    return row;
  });
}

/** Differenza dalla maratona in 4 ore: negativa = sotto le 4 ore. */
export const marathonVsTarget = (marathonSec: number): number => marathonSec - TARGET_MARATHON_SEC;

/** Passo (sec/km) → velocità (km/h), come sul tapis roulant. */
export const paceToKmh = (paceSecPerKm: number): number => 3600 / paceSecPerKm;

/** Velocità (km/h) → passo (sec/km). */
export const kmhToPace = (kmh: number): number => 3600 / kmh;

/** "10,5" o "10.5" → 10.5; undefined se non è una velocità plausibile (3–30 km/h). */
export function parseKmh(text: string): number | undefined {
  const n = Number(text.trim().replace(",", "."));
  return Number.isFinite(n) && n >= 3 && n <= 30 ? n : undefined;
}

/** Una cifra decimale, con la virgola: 10,6. */
export const formatKmh = (kmh: number): string => kmh.toFixed(1).replace(".", ",");
