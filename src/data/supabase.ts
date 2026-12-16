import { needsRefresh, parseSession, type CloudSession } from "../domain/backup";
import { importBackup, exportBackup } from "./storage";
import type { AppState } from "../domain/state";

/**
 * Backup nel cloud su Supabase, solo con fetch (nessuna libreria in più). La chiave "anon" è pubblica per
 * progetto: i dati sono protetti dalle regole di accesso della tabella (vedi supabase/schema.sql).
 * L'accesso è con codice a 6 cifre via email: funziona anche nell'app sulla schermata Home di iPhone.
 */

const URL_BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const SESSION_KEY = "coach.cloud.v1";

export const cloudConfigured = (): boolean => URL_BASE.startsWith("https://") && ANON.length > 20;

export function loadSession(): CloudSession | undefined {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as CloudSession) : undefined;
  } catch {
    return undefined;
  }
}

function saveSession(s: CloudSession | undefined): void {
  try {
    if (s) window.localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage bloccato */
  }
}

const nowSec = () => Math.floor(Date.now() / 1000);
const headers = (token?: string): Record<string, string> => ({ apikey: ANON, "content-type": "application/json", authorization: `Bearer ${token ?? ANON}` });

export type CloudError = "not_configured" | "network" | "bad_code" | "rate_limit" | "signed_out" | "server";

async function call(path: string, init: RequestInit): Promise<Response | CloudError> {
  if (!cloudConfigured()) return "not_configured";
  try {
    return await fetch(`${URL_BASE}${path}`, { ...init, cache: "no-store" });
  } catch {
    return "network";
  }
}

/** Manda il codice a 6 cifre all'indirizzo (crea l'account se è la prima volta). */
export async function requestCode(email: string): Promise<"ok" | CloudError> {
  const r = await call("/auth/v1/otp", { method: "POST", headers: headers(), body: JSON.stringify({ email, create_user: true }) });
  if (typeof r === "string") return r;
  if (r.ok) return "ok";
  return r.status === 429 ? "rate_limit" : "server";
}

export async function verifyCode(email: string, code: string): Promise<CloudSession | CloudError> {
  const r = await call("/auth/v1/verify", { method: "POST", headers: headers(), body: JSON.stringify({ type: "email", email, token: code.replace(/\s/g, "") }) });
  if (typeof r === "string") return r;
  if (!r.ok) return r.status === 429 ? "rate_limit" : r.status >= 500 ? "server" : "bad_code";
  const s = parseSession(await r.json().catch(() => undefined), nowSec(), email);
  if (!s) return "server";
  saveSession(s);
  return s;
}

export function signOut(): void {
  saveSession(undefined);
}

/** Sessione valida (rinnovata se serve), oppure undefined se bisogna rientrare. */
export async function activeSession(): Promise<CloudSession | undefined> {
  const s = loadSession();
  if (!s) return undefined;
  if (!needsRefresh(s, nowSec())) return s;
  const r = await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: headers(), body: JSON.stringify({ refresh_token: s.refreshToken }) });
  if (typeof r === "string") return r === "network" ? s : undefined; // senza rete riprovo dopo
  if (!r.ok) {
    if (r.status === 400 || r.status === 401) saveSession(undefined);
    return r.status >= 500 ? s : undefined;
  }
  const fresh = parseSession(await r.json().catch(() => undefined), nowSec(), s.email);
  if (fresh) saveSession(fresh);
  return fresh ?? s;
}

export interface RemoteBackup {
  updatedAt: string;
  state: AppState;
}

export async function fetchBackup(s: CloudSession): Promise<RemoteBackup | null | CloudError> {
  const r = await call("/rest/v1/backups?select=data,updated_at&limit=1", { headers: headers(s.accessToken) });
  if (typeof r === "string") return r;
  if (r.status === 401) return "signed_out";
  if (!r.ok) return "server";
  const rows = (await r.json().catch(() => [])) as { data?: unknown; updated_at?: string }[];
  if (!rows[0]?.data) return null;
  const imported = importBackup(JSON.stringify(rows[0].data));
  return imported.ok ? { updatedAt: rows[0].updated_at ?? "", state: imported.state } : "server";
}

export async function saveBackup(s: CloudSession, state: AppState): Promise<"ok" | CloudError> {
  const r = await call("/rest/v1/backups?on_conflict=user_id", {
    method: "POST",
    headers: { ...headers(s.accessToken), prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: s.userId, data: JSON.parse(exportBackup(state)), updated_at: new Date().toISOString() }),
  });
  if (typeof r === "string") return r;
  if (r.status === 401) return "signed_out";
  return r.ok ? "ok" : "server";
}
