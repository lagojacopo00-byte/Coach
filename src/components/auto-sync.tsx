"use client";

import { useEffect, useState } from "react";
import { fetchGarminActivities, getGarminStatus } from "../data/garmin-client";
import { fetchStravaActivities, getStravaStatus } from "../data/strava-client";
import { parsePrefs, shouldAutoSync, syncSinceSec, type AutoSyncPrefs } from "../domain/autosync";
import { applyImportDetailed } from "./import-runs";

const KEY = "coach.autosync";

export function readSyncPrefs(): AutoSyncPrefs {
  try {
    return parsePrefs(window.localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

export function writeSyncPrefs(p: AutoSyncPrefs): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage bloccato: pazienza */
  }
}

/** Alla riapertura dell'app importa da solo le corse nuove (Strava, altrimenti Garmin). Se non è collegato nulla, non fa nulla. */
export function AutoSync() {
  const [note, setNote] = useState<string>();

  useEffect(() => {
    let running = false;
    async function run() {
      const prefs = readSyncPrefs();
      const now = Date.now();
      if (running || !shouldAutoSync(now, prefs)) return;
      running = true;
      try {
        const strava = await getStravaStatus();
        let found: { added: number; from: string } | undefined;
        if (strava?.connected) {
          const r = await fetchStravaActivities(syncSinceSec(now, prefs));
          if (r.ok) found = { added: applyImportDetailed(r.activities).added, from: "Strava" };
        } else {
          const g = await getGarminStatus();
          if (g?.unlocked) {
            const r = await fetchGarminActivities();
            if (r.ok) found = { added: applyImportDetailed(r.activities).added, from: "Garmin" };
          }
        }
        if (found) {
          writeSyncPrefs({ ...readSyncPrefs(), lastAt: now });
          if (found.added > 0) {
            setNote(`${found.added === 1 ? "Importata 1 corsa" : `Importate ${found.added} corse`} da ${found.from}`);
            window.setTimeout(() => setNote(undefined), 6000);
          }
        }
      } finally {
        running = false;
      }
    }
    void run();
    const onVisible = () => document.visibilityState === "visible" && void run();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  if (!note) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-40 mx-auto w-fit max-w-[90%] rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-lg">
      {note}
    </div>
  );
}

/** Interruttore dell'import automatico (si trova nelle impostazioni). */
export function AutoSyncToggle() {
  const [off, setOff] = useState(() => readSyncPrefs().off === true);
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl bg-zinc-100 p-3 text-sm dark:bg-zinc-800">
      <span>
        <span className="block font-semibold">Importa da solo</span>
        <span className="block text-zinc-600 dark:text-zinc-400">Quando apri l&apos;app, le corse nuove entrano senza che tu faccia nulla.</span>
      </span>
      <input
        type="checkbox"
        className="h-6 w-6 shrink-0 accent-orange-500"
        checked={!off}
        onChange={(e) => {
          const next = !e.target.checked;
          setOff(next);
          writeSyncPrefs({ ...readSyncPrefs(), off: next || undefined });
        }}
      />
    </label>
  );
}
