import { needsRefresh, parseSession, type CloudSession } from "../domain/backup";
import { importBackup, exportBackup } from "./storage";
import type { AppState } from "../domain/state";
import type { WidgetPayload } from "../domain/widget";

/**
 * Backup nel cloud su Supabase, solo con fetch (nessuna libreria in più). La chiave "anon" è pubblica per
 * progetto: i dati sono protetti dalle regole di accesso della tabella (vedi supabase/schema.sql).
 * L'accesso è con email e password (nessuna email da inviare).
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
// Con la chiave nuova ("publishable") la chiave non va mandata come Bearer: solo `apikey`; il Bearer è per il token dell'utente.
const headers = (token?: string): Record<string, string> => ({ apikey: ANON, "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) });

export type CloudError = "not_configured" | "network" | "bad_login" | "weak_password" | "rate_limit" | "signed_out" | "server";

async function call(path: string, init: RequestInit): Promise<Response | CloudError> {
  if (!cloudConfigured()) return "not_configured";
  try {
    return await fetch(`${URL_BASE}${path}`, { ...init, cache: "no-store" });
  } catch {
    return "network";
  }
}

/**
 * Accede con email e password; se l'account non esiste lo crea (serve «Confirm email» spento su Supabase:
 * Authentication → Sign In / Providers → Email). Niente email da mandare, quindi niente SMTP da configurare.
 */
export async function signIn(email: string, password: string): Promise<CloudSession | CloudError> {
  const body = JSON.stringify({ email, password });
  const login = await call("/auth/v1/token?grant_type=password", { method: "POST", headers: headers(), body });
  if (typeof login === "string") return login;
  if (login.ok) {
    const s = parseSession(await login.json().catch(() => undefined), nowSec(), email);
    if (!s) return "server";
    saveSession(s);
    return s;
  }
  if (login.status === 429) return "rate_limit";
  if (login.status >= 500) return "server";
  // Credenziali non valide: o l'account non esiste (lo creo) o la password è sbagliata.
  const created = await call("/auth/v1/signup", { method: "POST", headers: headers(), body });
  if (typeof created === "string") return created;
  if (created.status === 429) return "rate_limit";
  if (created.status === 422 && password.length < 8) return "weak_password";
  if (!created.ok) return "bad_login";
  const s = parseSession(await created.json().catch(() => undefined), nowSec(), email);
  if (!s) return "bad_login"; // esiste già (password sbagliata) oppure «Confirm email» è ancora acceso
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

export async function saveBackup(s: CloudSession, state: AppState, widget?: WidgetPayload): Promise<"ok" | CloudError> {
  const r = await call("/rest/v1/backups?on_conflict=user_id", {
    method: "POST",
    headers: { ...headers(s.accessToken), prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: s.userId, data: JSON.parse(exportBackup(state)), updated_at: new Date().toISOString() }),
  });
  if (typeof r === "string") return r;
  if (r.status === 401) return "signed_out";
  if (!r.ok) return "server";
  // Dati del widget: a parte e senza obblighi (se la colonna non c'è, il backup è comunque salvo).
  if (widget) await call(`/rest/v1/backups?user_id=eq.${s.userId}`, { method: "PATCH", headers: { ...headers(s.accessToken), prefer: "return=minimal" }, body: JSON.stringify({ widget }) });
  return "ok";
}

/** URL e chiave pubblica del progetto (servono allo script del widget). */
export const cloudPublicConfig = () => ({ url: URL_BASE, key: ANON });

/** Il link segreto del widget; `null` se manca la colonna (non è stato eseguito supabase/widget.sql). */
export async function fetchWidgetToken(s: CloudSession): Promise<string | null | CloudError> {
  const r = await call("/rest/v1/backups?select=widget_token&limit=1", { headers: headers(s.accessToken) });
  if (typeof r === "string") return r;
  if (r.status === 401) return "signed_out";
  if (!r.ok) return null;
  const rows = (await r.json().catch(() => [])) as { widget_token?: string }[];
  return rows[0]?.widget_token ?? null;
}

export async function rotateWidgetToken(s: CloudSession): Promise<string | CloudError> {
  const token = crypto.randomUUID();
  const r = await call(`/rest/v1/backups?user_id=eq.${s.userId}`, { method: "PATCH", headers: { ...headers(s.accessToken), prefer: "return=minimal" }, body: JSON.stringify({ widget_token: token }) });
  if (typeof r === "string") return r;
  return r.ok ? token : "server";
}
