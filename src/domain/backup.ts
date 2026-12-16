import type { AppState } from "./state";

/** Backup nel cloud: regole pure (quando salvare, quando no). */

/** Stato "vuoto": app appena installata, niente da salvare. Non deve mai sovrascrivere un backup vero. */
export function isFreshState(s: AppState): boolean {
  return (
    s.runs.length === 0 &&
    s.gymLogs.length === 0 &&
    s.checkIns.length === 0 &&
    s.skips.length === 0 &&
    s.emomLogs.length === 0 &&
    s.customActivities.length === 0 &&
    s.dayExtras.length === 0 &&
    s.thresholdTests.length === 0 &&
    s.swaps.length === 0 &&
    s.halfResult === undefined &&
    !s.onboardingDone
  );
}

export interface StateCounts {
  runs: number;
  gymLogs: number;
}

export function stateCounts(s: Pick<AppState, "runs" | "gymLogs">): StateCounts {
  return { runs: s.runs.length, gymLogs: s.gymLogs.length };
}

export interface CloudSession {
  accessToken: string;
  refreshToken: string;
  /** Secondi Unix. */
  expiresAt: number;
  userId: string;
  email: string;
}

/** Da rinnovare se scade entro un minuto. */
export function needsRefresh(session: CloudSession, nowSec: number, marginSec = 60): boolean {
  return session.expiresAt - nowSec <= marginSec;
}

/** Legge la risposta di accesso/rinnovo di Supabase Auth. */
export function parseSession(raw: unknown, nowSec: number, fallbackEmail = ""): CloudSession | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const o = raw as Record<string, unknown>;
  const user = typeof o.user === "object" && o.user !== null ? (o.user as Record<string, unknown>) : undefined;
  if (typeof o.access_token !== "string" || typeof o.refresh_token !== "string" || typeof user?.id !== "string") return undefined;
  const expiresAt = typeof o.expires_at === "number" ? o.expires_at : typeof o.expires_in === "number" ? nowSec + o.expires_in : undefined;
  if (expiresAt === undefined) return undefined;
  return { accessToken: o.access_token, refreshToken: o.refresh_token, expiresAt, userId: user.id, email: typeof user.email === "string" ? user.email : fallbackEmail };
}

/** Si salva solo se c'è qualcosa di vero da salvare e i dati sono cambiati dall'ultimo salvataggio. */
export function shouldUpload(state: AppState, serialized: string, lastUploaded: string | undefined): boolean {
  return !isFreshState(state) && serialized !== lastUploaded;
}
