"use client";

import { useEffect, useSyncExternalStore, useState } from "react";
import { activeSession, cloudConfigured, fetchBackup, loadSession, saveBackup, signIn, signOut, type CloudError, type RemoteBackup } from "../data/supabase";
import { replaceState, useCoach } from "../data/store";
import { isFreshState, shouldUpload, stateCounts } from "../domain/backup";
import { widgetPayload } from "../domain/widget";
import type { AppState } from "../domain/state";
import { btnDanger, btnPrimary, btnSecondary, Field, inputCls, Section } from "./ui";
import { IconCheck } from "./icons";

/* Stato condiviso tra il sincronizzatore (sempre attivo) e la sezione nelle impostazioni. */
interface Status {
  email?: string;
  /** Su questo telefono e nel cloud ci sono dati diversi: l'utente deve scegliere. */
  choice?: RemoteBackup;
  lastSavedAt?: string;
  error?: string;
  busy?: boolean;
}
let status: Status = { email: typeof window === "undefined" ? undefined : loadSession()?.email };
const listeners = new Set<() => void>();
const setStatus = (p: Partial<Status>) => {
  status = { ...status, ...p };
  listeners.forEach((l) => l());
};
const subscribeStatus = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const useStatus = () => useSyncExternalStore(subscribeStatus, () => status, () => status);
/** Email con cui si è collegati al backup (undefined se non collegato). */
export const useCloudEmail = (): string | undefined => useStatus().email;

const ERR: Record<CloudError, string> = {
  not_configured: "Il backup nel cloud non è ancora configurato.",
  network: "Nessuna connessione: riprovo più tardi.",
  bad_login: "Email o password sbagliata. Se hai appena creato il progetto Supabase, controlla che «Confirm email» sia spento.",
  weak_password: "Password troppo corta: servono almeno 8 caratteri.",
  rate_limit: "Troppi tentativi: aspetta qualche minuto e riprova.",
  signed_out: "Sessione scaduta: rientra con l'email.",
  server: "Il server non risponde: riprovo più tardi.",
};

let lastUploaded: string | undefined;

async function upload(state: AppState, today: string): Promise<void> {
  const widget = widgetPayload(state, today);
  // Il widget cambia anche solo col passare dei giorni: lo salvo anche se lo stato è uguale.
  const serialized = JSON.stringify({ state, widget });
  if (!shouldUpload(state, serialized, lastUploaded)) return;
  const s = await activeSession();
  if (!s) return setStatus({ email: undefined });
  const r = await saveBackup(s, state, widget);
  if (r === "ok") {
    lastUploaded = serialized;
    setStatus({ lastSavedAt: new Date().toISOString(), error: undefined });
  } else {
    setStatus({ error: ERR[r] });
    if (r === "signed_out") setStatus({ email: undefined });
  }
}

/** Dopo l'accesso (o la riapertura): se nel cloud c'è già un backup, si sceglie; altrimenti si salva. */
async function afterSignIn(local: AppState, today: string, fromLogin: boolean): Promise<void> {
  const s = await activeSession();
  if (!s) return;
  setStatus({ email: s.email, busy: true });
  const remote = await fetchBackup(s);
  setStatus({ busy: false });
  if (typeof remote === "string") return setStatus({ error: ERR[remote] });
  if (remote === null) return void (await upload(local, today));
  // Telefono nuovo (vuoto) o accesso appena fatto: decide l'utente. Alla semplice riapertura vince il telefono in uso.
  if (fromLogin || isFreshState(local)) return setStatus({ choice: remote });
  setStatus({ lastSavedAt: remote.updatedAt });
}

/** Salva da solo nel cloud poco dopo ogni modifica, e quando esci dall'app. Se non sei collegato, non fa nulla. */
export function CloudSync() {
  const snap = useCoach();
  const st = useStatus();
  const state = snap?.state;
  const today = snap?.today;

  useEffect(() => {
    if (!state || !today || !cloudConfigured() || !st.email || st.choice || st.busy) return;
    const t = window.setTimeout(() => void upload(state, today), 15_000);
    const flush = () => document.visibilityState === "hidden" && void upload(state, today);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [state, today, st.email, st.choice, st.busy]);

  // All'apertura con una sessione già presente: controlla se nel cloud c'è qualcosa di più nuovo.
  useEffect(() => {
    if (state && cloudConfigured() && loadSession() && !status.choice && status.lastSavedAt === undefined) void afterSignIn(state, today ?? "", false);
    // solo al primo stato disponibile
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state === undefined]);
  return null;
}

const dateText = (iso: string) => new Date(iso).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function CloudBackupSection({ state, today }: { state: AppState; today: string }) {
  const st = useStatus();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (!cloudConfigured()) {
    return (
      <Section title="Backup automatico" hint="da attivare" icon={<IconCheck className="h-5 w-5" />} tint="bg-emerald-500">
        <div className="space-y-2 text-sm">
          <p className="font-medium">Salva i tuoi dati da solo nel cloud, così non li perdi mai. Si attiva una volta sola:</p>
          <ol className="list-decimal space-y-1 pl-5 text-zinc-600 dark:text-zinc-400">
            <li>Crea un progetto gratuito su supabase.com.</li>
            <li>In SQL Editor incolla ed esegui il contenuto di <span className="font-mono">supabase/schema.sql</span> (è nel repository).</li>
            <li>In Authentication → Sign In / Providers → Email spegni «Confirm email» (così l&apos;account si crea senza mandare email).</li>
            <li>Su Vercel → Settings → Environment Variables aggiungi <span className="font-mono">NEXT_PUBLIC_SUPABASE_URL</span> e <span className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> (Project Settings → API), poi Redeploy.</li>
          </ol>
        </div>
      </Section>
    );
  }

  const counts = (s: AppState) => `${stateCounts(s).runs} corse, ${stateCounts(s).gymLogs} allenamenti di palestra`;

  return (
    <Section title="Backup automatico" hint={st.email ? "attivo" : "da attivare"} icon={<IconCheck className="h-5 w-5" />} tint="bg-emerald-500" open={!st.email}>
      {st.choice ? (
        <div className="space-y-3 text-sm">
          <p className="font-semibold">Nel cloud c&apos;è già un backup del {dateText(st.choice.updatedAt)}.</p>
          <p className="text-zinc-600 dark:text-zinc-400">Cloud: {counts(st.choice.state)}. Questo telefono: {counts(state)}.</p>
          <button type="button" className={`${btnPrimary} w-full`} onClick={() => {
            if (!window.confirm("Sostituire i dati di questo telefono con il backup del cloud?")) return;
            replaceState(st.choice!.state);
            lastUploaded = JSON.stringify(st.choice!.state);
            setStatus({ choice: undefined, lastSavedAt: st.choice!.updatedAt });
          }}>Ripristina dal cloud</button>
          <button type="button" className={`${btnSecondary} w-full`} onClick={async () => {
            if (!window.confirm("Sostituire il backup nel cloud con i dati di questo telefono?")) return;
            setStatus({ choice: undefined });
            await upload(state, today);
          }}>Tieni i dati di questo telefono</button>
        </div>
      ) : st.email ? (
        <div className="space-y-3 text-sm">
          <p>Collegato come <b>{st.email}</b>. I tuoi dati si salvano da soli pochi secondi dopo ogni modifica.</p>
          <p className="rounded-xl bg-zinc-100 p-3 dark:bg-zinc-800">{st.lastSavedAt ? `Ultimo backup: ${dateText(st.lastSavedAt)}` : "Nessun backup ancora in questa sessione."}</p>
          {st.error ? <p role="alert" className="font-medium text-red-600">{st.error}</p> : null}
          <button type="button" className={`${btnPrimary} w-full`} disabled={busy} onClick={async () => { setBusy(true); lastUploaded = undefined; await upload(state, today); setBusy(false); }}>{busy ? "Salvo…" : "Salva ora"}</button>
          <button type="button" className={`${btnDanger} w-full`} onClick={() => { if (window.confirm("Scollegare il backup? I dati nel cloud restano.")) { signOut(); setStatus({ email: undefined, lastSavedAt: undefined }); } }}>Scollega</button>
        </div>
      ) : (
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setMsg(undefined);
          const r = await signIn(email.trim(), password);
          if (typeof r === "string") setMsg(ERR[r]);
          else { setPassword(""); await afterSignIn(state, today, true); }
          setBusy(false);
        }}>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Salva i dati nel cloud, sempre e da solo. Scrivi email e una password (almeno 8 caratteri): la prima volta l&apos;account si crea da solo.</p>
          <Field label="Email"><input type="email" autoComplete="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <Field label="Password"><input type="password" autoComplete="current-password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required /></Field>
          <button type="submit" className={`${btnPrimary} w-full`} disabled={busy}>{busy ? "Un attimo…" : "Accedi o crea account"}</button>
          {msg ? <p role="status" className="rounded-xl bg-zinc-100 p-3 text-sm dark:bg-zinc-800">{msg}</p> : null}
        </form>
      )}
    </Section>
  );
}
