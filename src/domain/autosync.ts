/** Import automatico delle corse: quando provarci. Logica pura, testata. */

export const AUTOSYNC_MIN_GAP_MS = 10 * 60 * 1000;
const DAY_MS = 86_400_000;

export interface AutoSyncPrefs {
  /** L'utente l'ha spento. */
  off?: boolean;
  /** Ultimo tentativo riuscito (ms). */
  lastAt?: number;
}

/** Si prova all'apertura e al ritorno nell'app, ma al massimo ogni 10 minuti. */
export function shouldAutoSync(now: number, prefs: AutoSyncPrefs): boolean {
  if (prefs.off) return false;
  return prefs.lastAt === undefined || now - prefs.lastAt >= AUTOSYNC_MIN_GAP_MS || now < prefs.lastAt;
}

/** Da quando chiedere le corse: due giorni prima dell'ultimo import (per sicurezza), al massimo 30 giorni fa. */
export function syncSinceSec(now: number, prefs: AutoSyncPrefs): number {
  const floor = now - 30 * DAY_MS;
  const from = prefs.lastAt !== undefined ? Math.max(floor, prefs.lastAt - 2 * DAY_MS) : floor;
  return Math.floor(from / 1000);
}

export function parsePrefs(raw: string | null): AutoSyncPrefs {
  try {
    const o = JSON.parse(raw ?? "{}") as Partial<AutoSyncPrefs>;
    return { ...(o.off === true ? { off: true } : {}), ...(typeof o.lastAt === "number" && Number.isFinite(o.lastAt) ? { lastAt: o.lastAt } : {}) };
  } catch {
    return {};
  }
}
