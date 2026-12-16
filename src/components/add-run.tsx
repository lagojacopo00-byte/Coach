"use client";

import { useState } from "react";
import { fetchGarminActivities, garminErrorText } from "../data/garmin-client";
import { errorText, fetchStravaActivities } from "../data/strava-client";
import { formatDuration, shortDate } from "../domain/guidance";
import type { AppState } from "../domain/state";
import { notImported, type ImportedActivity } from "../domain/strava";
import { useGarminStatus } from "./garmin-card";
import { applyImport } from "./import-runs";
import { plannedKindOn, RunForm } from "./run-form";
import { useStravaStatus } from "./strava-card";
import { btnPrimary, btnSecondary, CheckBadge } from "./ui";

const km1 = (n: number) => `${n.toFixed(1).replace(".", ",")} km`;

/** "Aggiungi corsa": si apre con l'import da Garmin/Strava (se attivo) e il form a mano. */
export function AddRunPanel({ state, today, onSaved }: { state: AppState; today: string; onSaved?: () => void }) {
  const [prefill, setPrefill] = useState<ImportedActivity | undefined>();
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState(false);
  return (
      <div className="space-y-3">
        <ImportBox state={state} onPick={(a) => { setSaved(false); setPrefill(a); setRound((n) => n + 1); }} />
        {saved ? <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"><CheckBadge /> Corsa salvata</p> : null}
        <p className="text-sm font-semibold">{prefill ? `Dati da ${prefill.source === "garmin" ? "Garmin" : "Strava"}: controlla e salva` : "Scrivi i dati a mano"}</p>
        <RunForm
          key={`${prefill?.source ?? "m"}-${prefill?.id ?? 0}-${round}`}
          date={prefill?.date ?? today}
          defaultKind={plannedKindOn(prefill?.date ?? today)}
          prefill={prefill}
          dateEditable
          onSaved={() => { setPrefill(undefined); setRound((n) => n + 1); setSaved(true); onSaved?.(); }}
        />
      </div>
  );
}

function ImportBox({ state, onPick }: { state: AppState; onPick: (a: ImportedActivity) => void }) {
  const garmin = useGarminStatus();
  const strava = useStravaStatus();
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<ImportedActivity[] | undefined>();
  const [msg, setMsg] = useState<string | undefined>();
  const source = garmin?.unlocked ? "garmin" : strava?.connected ? "strava" : undefined;

  if (!source) {
    return (
      <p className="text-sm text-zinc-500">
        {garmin?.configured ? "Per importare dal Garmin sblocca prima l'import dal Profilo." : "Per importare le corse dal Garmin, attiva l'import dal Profilo."}
      </p>
    );
  }
  const label = source === "garmin" ? "Garmin" : "Strava";

  async function load() {
    setBusy(true);
    setMsg(undefined);
    const r = source === "garmin" ? await fetchGarminActivities() : await fetchStravaActivities();
    setBusy(false);
    if (!r.ok) return setMsg(source === "garmin" ? garminErrorText(r.error as never) : errorText(r.error as never));
    const fresh = notImported(state.runs, r.activities);
    setItems(fresh);
    if (fresh.length === 0) setMsg(`Nessuna corsa nuova su ${label} negli ultimi 30 giorni.`);
  }

  return (
    <div className="space-y-2">
      <button type="button" className={`${btnPrimary} w-full`} disabled={busy} onClick={load}>
        {busy ? `Cerco su ${label}…` : `Cerca le ultime corse su ${label}`}
      </button>
      {items && items.length > 0 ? (
        <>
          <ul className="space-y-2">
            {items.map((a) => (
              <li key={`${a.source}-${a.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-medium">{a.name}</span>
                  <span className="text-zinc-500">{shortDate(a.date)} · {km1(a.km)}{a.durationSec > 0 ? ` · ${formatDuration(a.durationSec)}` : ""}</span>
                </span>
                <button type="button" className={`${btnSecondary} !min-h-10 shrink-0 !px-3`} onClick={() => onPick(a)}>Usa</button>
              </li>
            ))}
          </ul>
          <button type="button" className={`${btnSecondary} w-full`} onClick={() => { setMsg(applyImport(items)); setItems(undefined); }}>
            Importa tutte ({items.length})
          </button>
        </>
      ) : null}
      {msg ? <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">{msg}</p> : null}
    </div>
  );
}
