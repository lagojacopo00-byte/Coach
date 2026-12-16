"use client";

import { useEffect, useState } from "react";
import { activeSession, cloudConfigured, cloudPublicConfig, fetchWidgetToken, rotateWidgetToken } from "../data/supabase";
import { widgetScript } from "../domain/widget-script";
import { useCloudEmail } from "./cloud-backup";
import { IconTimer } from "./icons";
import { btnPrimary, btnSecondary, Section } from "./ui";

/** Widget per la Home dell'iPhone (con l'app gratuita Scriptable): anelli della settimana e allenamento di oggi. */
export function WidgetSection() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [msg, setMsg] = useState<string>();
  const [shown, setShown] = useState(false);
  const configured = cloudConfigured();
  const email = useCloudEmail();

  useEffect(() => {
    if (!configured) return;
    let alive = true;
    activeSession().then(async (s) => {
      if (!s) return alive && setToken(undefined);
      const t = await fetchWidgetToken(s);
      if (alive) setToken(typeof t === "string" && t.length === 36 ? t : null);
    });
    return () => {
      alive = false;
    };
  }, [configured, email]);

  const script = token ? widgetScript({ ...cloudPublicConfig(), token }) : "";

  return (
    <Section title="Widget iPhone" hint="con Scriptable" icon={<IconTimer className="h-5 w-5" />} tint="bg-pink-500">
      {!configured ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Prima attiva il backup automatico (sezione «I tuoi dati»): il widget legge i dati da lì.</p>
      ) : token === undefined ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Accedi al backup automatico (sezione «I tuoi dati») per attivare il widget.</p>
      ) : token === null ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Manca un passaggio su Supabase: in SQL Editor incolla ed esegui <span className="font-mono">supabase/widget.sql</span>, poi riapri questa pagina.
        </p>
      ) : (
        <div className="space-y-3 text-sm">
          <p>Un widget per la Home con gli <b>anelli della settimana</b> e l&apos;<b>allenamento di oggi</b>.</p>
          <ol className="list-decimal space-y-1 pl-5 text-zinc-600 dark:text-zinc-400">
            <li>Dall&apos;App Store installa <b>Scriptable</b> (gratis).</li>
            <li>Qui sotto tocca «Copia lo script».</li>
            <li>In Scriptable premi «+», incolla, e chiamalo «Coach».</li>
            <li>Sulla Home: tieni premuto, «+», scegli Scriptable (media), poi Modifica widget → Script: Coach.</li>
          </ol>
          <button
            type="button"
            className={`${btnPrimary} w-full`}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(script);
                setMsg("Copiato. Ora incollalo in Scriptable.");
              } catch {
                setShown(true);
                setMsg("Non riesco a copiare da solo: tieni premuto sul testo qui sotto, Seleziona tutto, Copia.");
              }
            }}
          >
            Copia lo script
          </button>
          {shown ? <textarea readOnly rows={6} className="w-full rounded-xl border border-zinc-300 p-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900" value={script} onFocus={(e) => e.currentTarget.select()} /> : null}
          <p className="text-xs text-zinc-500">I dati del widget si aggiornano quando apri l&apos;app. Il link segreto è dentro lo script: se lo condividi per sbaglio, rigeneralo.</p>
          <button
            type="button"
            className={`${btnSecondary} w-full`}
            onClick={async () => {
              if (!window.confirm("Generare un nuovo link? Il widget attuale smette di funzionare finché non incolli il nuovo script.")) return;
              const s = await activeSession();
              if (!s) return setMsg("Accedi di nuovo al backup.");
              const t = await rotateWidgetToken(s);
              if (t.length === 36) { setToken(t); setMsg("Nuovo link creato: copia di nuovo lo script."); } else setMsg("Non riesco a rigenerare il link: riprova.");
            }}
          >
            Rigenera il link
          </button>
          {msg ? <p role="status" className="rounded-xl bg-zinc-100 p-3 dark:bg-zinc-800">{msg}</p> : null}
        </div>
      )}
    </Section>
  );
}
