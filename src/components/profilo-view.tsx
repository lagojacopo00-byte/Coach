"use client";

import Link from "next/link";
import { useState } from "react";
import { exportBackup, importBackup } from "../data/storage";
import { replaceState, setSimDate, updateState } from "../data/store";
import { stopStatus } from "../domain/coach";
import { formatDuration, parseDuration, shortDate } from "../domain/guidance";
import { applyOnboarding, onboardingCheckIn, validateOnboarding, type OnboardingInput } from "../domain/profile";
import { ELEVATION_SEC_PER_GAIN_PER_KM, FIVE_K_HR_TO_LTHR, FIVE_K_PACE_TO_THRESHOLD, HALF_CHECKPOINT_SEC, halfAdvice, TWENTY_MIN_HR_TO_LTHR, TWENTY_MIN_PACE_TO_THRESHOLD } from "../domain/rules";
import {
  addCheckIn,
  applyOnboardingToState,
  clearRunStop,
  initialState,
  recordFiveKTest,
  recordHalf,
  setLthr,
  recordTwentyMinTest,
  removeThresholdTest,
  type AppState,
} from "../domain/state";
import { easyPaceRange, formatPace, hrZones, thresholdPaceRange } from "../domain/zones";
import { IconCheck, IconChevron, IconDumbbell, IconInfo, IconRuns, IconStretch, IconTimer, IconUser } from "./icons";
import { AdviceList, btnDanger, btnPrimary, btnSecondary, Card, Field, H2, inputCls, Section } from "./ui";
import { CloudBackupSection } from "./cloud-backup";
import { WidgetSection } from "./widget-section";
import { GarminSection } from "./garmin-card";
import { StravaSection } from "./strava-card";
import { TimeInput } from "./time-input";
import { WithCoach } from "./with-coach";

const num = (v: string): number | undefined => (v.trim() === "" ? undefined : Number(v.replace(",", ".")));

export function ProfiloView() {
  return (
    <WithCoach>
      {({ state, today, simDate }) => (
        <>
          <Hero state={state} />
          <StopSection state={state} today={today} />

          <Group title="Come si usa">
            <HelpSection />
          </Group>

          <Group title="Il tuo profilo">
            <Onboarding state={state} today={today} />
            <Zones state={state} />
          </Group>

          <Group title="Allenamento">
            <SettingsLink href="/palestra?start=edit" icon={<IconDumbbell className="h-5 w-5" />} tint="bg-blue-500" title="Modifica la scheda di palestra" sub="Esercizi, serie e ripetizioni" />
            <SettingsLink href="/mobilita" icon={<IconStretch className="h-5 w-5" />} tint="bg-teal-500" title="Mobilità e stretching" sub="Routine con cronometro" />
            <SettingsLink href="/todo" icon={<IconCheck className="h-5 w-5" />} tint="bg-amber-500" title="Cose da fare" sub="Visita, iscrizioni, attrezzatura" />
            <ThresholdTest state={state} today={today} />
            <HalfTest state={state} today={today} />
          </Group>

          <Group title="Collegamenti">
            <StravaSection />
            <GarminSection />
            <WidgetSection />
          </Group>

          <Group title="I tuoi dati">
            <CloudBackupSection state={state} today={today} />
            <Backup state={state} />
          </Group>

          <Group title="Avanzate">
            <Tools simDate={simDate} today={today} />
          </Group>
          <p className="mt-6 text-center text-xs text-zinc-500">Versione {process.env.NEXT_PUBLIC_BUILD}</p>
        </>
      )}
    </WithCoach>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <H2>{title}</H2>
      <div className="space-y-3 [&>details]:mt-0">{children}</div>
    </>
  );
}

function SettingsLink({ href, icon, tint, title, sub }: { href: string; icon: React.ReactNode; tint: string; title: string; sub: string }) {
  return (
    <Link href={href} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
      <span className="flex items-center gap-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white ${tint}`}>{icon}</span>
        <span>
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-zinc-500">{sub}</span>
        </span>
      </span>
      <IconChevron className="h-4 w-4 shrink-0 text-zinc-500" />
    </Link>
  );
}

const HELP: { q: string; a: string }[] = [
  { q: "Come segno un allenamento?", a: "Dalla pagina Oggi tocca «Fatto» (o «Non fatto»). Per un altro giorno, tocca il giorno in Settimane." },
  { q: "Come aggiungo un allenamento in più?", a: "Tocca un giorno (in Oggi o in Settimane) e poi «+ Aggiungi allenamento»: corsa, palestra, EMOM o altro." },
  { q: "Come sposto un allenamento?", a: "Tocca il giorno e scegli su quale giorno della settimana spostarlo." },
  { q: "Dove vedo e modifico la palestra?", a: "Nella scheda Palestra: apri Full body A, B o EMOM per vedere gli esercizi, modificarli e rivedere gli allenamenti fatti." },
  { q: "Come importo le corse dal Garmin?", a: "Collega Strava qui sotto («Collegamenti»): il Garmin sincronizza su Strava. Quando vuoi, premi «Importa le corse» e le nuove entrano nell'app." },
  { q: "Cosa sono le zone e il ritmo?", a: "Dopo un test (20 minuti o 5 km) l'app calcola le tue zone di frequenza cardiaca e i ritmi di allenamento. Fino ad allora si corre a sensazione: dovresti riuscire a parlare." },
  { q: "Dove sono salvati i miei dati?", a: "Solo su questo telefono. Fai ogni tanto un backup (sezione «I tuoi dati»): se cancelli i dati di Safari li perdi." },
  { q: "E se ho dolore?", a: "Scrivilo nel check-in («Come stai?»). Un dolore puntiforme sull'osso della tibia significa stop alla corsa e visita da un professionista: il coach non è un medico." },
];

function HelpSection() {
  return (
    <Section title="Domande frequenti" icon={<IconInfo className="h-5 w-5" />} tint="bg-sky-500">
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {HELP.map((h) => (
          <li key={h.q} className="py-3">
            <p className="font-semibold">{h.q}</p>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{h.a}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Hero({ state }: { state: AppState }) {
  const p = state.profile;
  const cell = (v: string | number | undefined, label: string) => (
    <div className="rounded-2xl bg-white/15 px-2 py-2 text-center">
      <div className="text-xl font-bold leading-tight">{v ?? "–"}</div>
      <div className="text-xs opacity-90">{label}</div>
    </div>
  );
  return (
    <div className="mb-3 rounded-3xl bg-gradient-to-br from-violet-500 via-purple-600 to-fuchsia-600 p-4 text-white shadow-sm">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20"><IconUser className="h-7 w-7" /></span>
        <div>
          <p className="text-lg font-bold leading-tight">{p.name || "Il tuo profilo"}</p>
          <p className="text-sm opacity-90">Roma {shortDate(p.raceDate)} · obiettivo {formatPace(p.targetPaceSecPerKm)}/km</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {cell(p.age, "anni")}
        {cell(p.maxHr, "FC max")}
        {cell(p.lthr, "FC soglia")}
      </div>
    </div>
  );
}

function StopSection({ state, today }: { state: AppState; today: string }) {
  const stop = stopStatus(state);
  if (!stop.active) return null;
  const since = stop.since;
  return (
    <Card tone="stop" className="mb-4">
      <p className="font-semibold">Corsa sospesa dal {stop.since ? shortDate(stop.since) : ""}</p>
      <p className="mt-1 text-sm">Dolore puntiforme sull&apos;osso della tibia: bici al posto della corsa e valutazione da un medico o fisioterapista dello sport. Il coach non è un medico.</p>
      {since !== undefined && today > since ? (
        <button
          type="button"
          className={`${btnDanger} mt-3 w-full`}
          onClick={() => {
            if (window.confirm("Confermi di essere stato valutato da un professionista e di poter riprendere a correre?")) {
              updateState((s) => clearRunStop(s, today));
            }
          }}
        >
          Valutato da un professionista: riprendo
        </button>
      ) : (
        <p className="mt-3 text-sm font-medium">Il via libera si può registrare dal giorno dopo la segnalazione, dopo la visita.</p>
      )}
    </Card>
  );
}

function Onboarding({ state, today }: { state: AppState; today: string }) {
  const o = state.onboarding ?? {};
  const [age, setAge] = useState(o.age?.toString() ?? state.profile.age?.toString() ?? "");
  const [rhr, setRhr] = useState(o.restingHr?.toString() ?? state.profile.restingHr?.toString() ?? "");
  const [mhr, setMhr] = useState(o.maxHr?.toString() ?? state.profile.maxHr?.toString() ?? "");
  const [km4, setKm4] = useState(o.weeklyKmLast4?.toString() ?? "");
  const [tib, setTib] = useState(o.tibiaPain?.toString() ?? "0");
  const [tibType, setTibType] = useState<"diffuso" | "puntiforme">(o.tibiaPainType ?? "diffuso");
  const [shoes, setShoes] = useState(o.shoes ?? "");
  const [shoesKm, setShoesKm] = useState(o.shoesKm?.toString() ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  function save() {
    const input: OnboardingInput = {
      age: num(age), restingHr: num(rhr), maxHr: num(mhr), weeklyKmLast4: num(km4),
      tibiaPain: num(tib), tibiaPainType: tibType, shoes: shoes.trim() || undefined, shoesKm: num(shoesKm),
    };
    const errs = validateOnboarding(input);
    setErrors(errs);
    if (errs.length > 0) return setSaved(false);
    updateState((s) => {
      let next = applyOnboardingToState(s, input, applyOnboarding(s.profile, input));
      const c = onboardingCheckIn(input, today);
      if (c) next = addCheckIn(next, c);
      return next;
    });
    setSaved(true);
  }

  return (
    <Section title="I tuoi dati" icon={<IconUser className="h-5 w-5" />} tint="bg-violet-500" hint={state.onboardingDone ? undefined : "da completare"}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Età"><input inputMode="numeric" className={inputCls} value={age} onChange={(e) => setAge(e.target.value)} /></Field>
            <Field label="FC riposo"><input inputMode="numeric" className={inputCls} value={rhr} onChange={(e) => setRhr(e.target.value)} /></Field>
            <Field label="FC max"><input inputMode="numeric" className={inputCls} value={mhr} onChange={(e) => setMhr(e.target.value)} /></Field>
          </div>
          <Field label="Km/settimana ultime 4 settimane (media)" hint="Serve al coach per il tetto +10% (R1)."><input inputMode="decimal" className={inputCls} value={km4} onChange={(e) => setKm4(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Dolore tibie oggi: ${tib}/10`}><input type="range" min={0} max={10} value={tib} onChange={(e) => setTib(e.target.value)} className="w-full" /></Field>
            <Field label="Tipo">
              <select className={inputCls} value={tibType} onChange={(e) => setTibType(e.target.value as "diffuso" | "puntiforme")}>
                <option value="diffuso">Diffuso</option><option value="puntiforme">Puntiforme</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Scarpe"><input className={inputCls} value={shoes} onChange={(e) => setShoes(e.target.value)} /></Field>
            <Field label="Km scarpe"><input inputMode="numeric" className={inputCls} value={shoesKm} onChange={(e) => setShoesKm(e.target.value)} /></Field>
          </div>
          <p className="text-xs text-zinc-500">Giorni fissi: corsa mar/gio/dom, palestra lun/mer (il piano è costruito su questi).</p>
          {errors.map((e) => <p key={e} role="alert" className="text-sm font-medium text-red-600">{e}</p>)}
          <button type="submit" className={`${btnPrimary} w-full`}>Salva</button>
          {saved ? <p className="text-center text-sm text-emerald-700 dark:text-emerald-300">Salvato.</p> : null}
        </form>
      </Section>
  );
}

/** Zone FC e ritmi a partire da LTHR e ritmo di soglia. */
function ZonesTable({ lthr, thresholdPace }: { lthr: number; thresholdPace: number }) {
  const z = hrZones(lthr);
  const e = easyPaceRange(thresholdPace);
  const t = thresholdPaceRange(thresholdPace);
  return (
    <>
      <table className="w-full text-sm">
        <tbody>
          {z.map((x) => (
            <tr key={x.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800">
              <td className="py-1 font-semibold">{x.id}</td><td>{x.name}</td>
              <td className="text-right">{x.max ? `${x.min}–${x.max}` : `≥${x.min}`} bpm</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm">LTHR <b>{lthr}</b> bpm · Easy: <b>{formatPace(e.fast)}–{formatPace(e.slow)}</b>/km · Soglia: <b>{formatPace(t.fast)}–{formatPace(t.slow)}</b>/km (centro {formatPace(thresholdPace)}) · RM: <b>5:40</b>/km</p>
    </>
  );
}

/** LTHR a mano: se la conosci (Garmin, allenamenti) vale più della stima del test. */
function LthrEditor({ current }: { current: number }) {
  const [v, setV] = useState("");
  const [error, setError] = useState<string>();
  return (
    <form
      className="mt-3 flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          updateState((s) => setLthr(s, Number(v)));
          setError(undefined);
          setV("");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Valore non valido.");
        }
      }}
    >
      <div className="flex-1">
        <Field label="Imposta la LTHR a mano" hint={`Ora ${current} bpm. Le zone si ricalcolano.`}>
          <input inputMode="numeric" className={inputCls} value={v} onChange={(e) => setV(e.target.value)} placeholder="bpm" />
        </Field>
        {error ? <p role="alert" className="text-sm font-medium text-red-600">{error}</p> : null}
      </div>
      <button type="submit" className={btnSecondary}>Imposta</button>
    </form>
  );
}

function Zones({ state }: { state: AppState }) {
  const p = state.profile;
  if (!p.lthr || !p.thresholdPaceSecPerKm) {
    return (
      <Section title="Zone e ritmi" icon={<IconRuns className="h-5 w-5" />} tint="bg-emerald-500"><p className="text-sm">Dopo il test (20&apos; o 5 km) inserisci il risultato nella sezione «Test»: l&apos;app stima soglia e zone FC e ricalcola i ritmi. Fino ad allora si corre a sensazione (talk test).</p></Section>
    );
  }
  return (
    <Section title="Zone e ritmi" icon={<IconRuns className="h-5 w-5" />} tint="bg-emerald-500" hint={`LTHR ${p.lthr}`}>
        <ZonesTable lthr={p.lthr} thresholdPace={p.thresholdPaceSecPerKm} />
        <LthrEditor current={p.lthr} />
        <p className="mt-2 text-xs text-zinc-500">Imposta la stessa LTHR sul Garmin per avere le zone giuste sull&apos;orologio. I ritmi sono indicazioni: il talk test resta il criterio per l&apos;easy. La LTHR del test è una stima: se non sei riuscito a spingere esce troppo bassa.</p>
      </Section>
  );
}

function ThresholdTest({ state, today }: { state: AppState; today: string }) {
  const [method, setMethod] = useState<"5k" | "20min">("5k");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [hr, setHr] = useState("");
  const [gain, setGain] = useState("");
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();
  const [result, setResult] = useState<{ lthr: number; pace: number } | undefined>();

  function save() {
    try {
      let msg = "";
      if (method === "5k") {
        const timeSec = parseDuration(time);
        if (!timeSec) return setError("Tempo non valido: scrivi solo le cifre (es. 2400 diventa 24:00).");
        updateState((s) => {
          const r = recordFiveKTest(s, { date, timeSec, avgHr: Number(hr) });
          const five = Math.round(timeSec / 5);
          msg = `5 km a ${formatPace(five)}/km. Stima: soglia ${formatPace(r.recalculation.thresholdPaceSecPerKm)}/km · LTHR ${r.recalculation.lthr} bpm · easy ${formatPace(r.recalculation.easy.fast)}–${formatPace(r.recalculation.easy.slow)}/km. Metti la stessa LTHR sul Garmin.`;
          setResult({ lthr: r.recalculation.lthr, pace: r.recalculation.thresholdPaceSecPerKm });
          return r.state;
        });
      } else {
        const paceSec = parseDuration(time);
        if (!paceSec) return setError("Ritmo non valido: scrivi solo le cifre (es. 530 diventa 5:30).");
        updateState((s) => {
          const r = recordTwentyMinTest(s, { date, paceSecPerKm: paceSec, avgHr: Number(hr), ...(gain.trim() ? { elevationGainM: Number(gain.replace(",", ".")) } : {}) });
          msg = `20' a ${formatPace(paceSec)}/km. Stima: soglia ${formatPace(r.recalculation.thresholdPaceSecPerKm)}/km · LTHR ${r.recalculation.lthr} bpm · easy ${formatPace(r.recalculation.easy.fast)}–${formatPace(r.recalculation.easy.slow)}/km.${r.notes.length > 0 ? ` Correzioni: ${r.notes.join("; ")}.` : ""}${r.reliability === "bassa" ? " Affidabilità bassa: valori provvisori, da confermare con un test di controllo (5 km, settimana 9)." : ""}`;
          setResult({ lthr: r.recalculation.lthr, pace: r.recalculation.thresholdPaceSecPerKm });
          return r.state;
        });
      }
      setError(undefined);
      setDone(msg);
    } catch (e) {
      setDone(undefined);
      setError(e instanceof Error ? e.message : "Valori non validi.");
    }
  }

  const tab = (m: "5k" | "20min", label: string) => (
    <button type="button" aria-pressed={method === m} onClick={() => { setMethod(m); setError(undefined); setDone(undefined); setTime(""); }} className={`min-h-11 flex-1 rounded-xl border px-3 text-sm font-medium ${method === m ? "border-orange-500 bg-orange-500 text-white" : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"}`}>{label}</button>
  );

  return (
    <Section title="Test · ricalcolo ritmi" icon={<IconTimer className="h-5 w-5" />} tint="bg-sky-500">
        <div className="mb-3 flex gap-2" role="group" aria-label="Tipo di test">{tab("5k", "5 km")}{tab("20min", "20 minuti")}</div>
        {method === "5k" ? (
          <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">A riposo da 48h, in piano: 15&apos; di riscaldamento, poi 5 km il più veloce che riesci a tenere. Inserisci il <b>tempo</b> e la <b>FC media</b> di tutto il 5 km.</p>
        ) : (
          <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">20&apos; a tutta dopo il riscaldamento. Inserisci il <b>ritmo medio</b> e la <b>FC media</b> dei 20&apos;; se c&apos;era dislivello scrivi il <b>D+</b>: l&apos;app corregge il ritmo e ti dice quanto fidarti.</p>
        )}
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Field label="Data"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            {method === "5k" ? (
              <Field label="Tempo dei 5 km"><TimeInput value={time} onChange={setTime} placeholder="00:00" /></Field>
            ) : (
              <Field label="Ritmo medio dei 20'"><TimeInput value={time} onChange={setTime} placeholder="0:00" /></Field>
            )}
            <Field label="FC media"><input inputMode="numeric" className={inputCls} value={hr} onChange={(e) => setHr(e.target.value)} placeholder="bpm" /></Field>
          </div>
          {method === "20min" ? (
            <>
              <Field label="Dislivello positivo (D+)" hint="Metri saliti durante i 20'. Vuoto se in piano."><input inputMode="decimal" className={inputCls} value={gain} onChange={(e) => setGain(e.target.value)} placeholder="m" /></Field>
            </>
          ) : null}
          {error ? <p role="alert" className="text-sm font-medium text-red-600">{error}</p> : null}
          <button type="submit" className={`${btnPrimary} w-full`}>Ricalcola zone e ritmi</button>
          {done ? (
            <div className="rounded-xl bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40">
              <p>{done}</p>
              {result ? <div className="mt-3"><ZonesTable lthr={result.lthr} thresholdPace={result.pace} /></div> : null}
            </div>
          ) : null}
        </form>
        <p className="mt-3 text-xs text-zinc-500">
          {method === "5k"
            ? `Sono stime: il ritmo di soglia è il ritmo dei 5 km +${((FIVE_K_PACE_TO_THRESHOLD - 1) * 100).toFixed(1).replace(".", ",")}% (formula di Riegel, circa il ritmo dei 10 km), la LTHR è il ${Math.round(FIVE_K_HR_TO_LTHR * 100)}% della FC media (un 5 km a tutta sta sopra la soglia). Se la tua LTHR vera è diversa, dimmelo e correggo il coefficiente.`
            : `Sono stime: soglia = ritmo dei 20' +${Math.round((TWENTY_MIN_PACE_TO_THRESHOLD - 1) * 100)}% (circa il ritmo dei 10 km), LTHR = ${Math.round(TWENTY_MIN_HR_TO_LTHR * 100)}% della FC media. Il dislivello toglie ${String(ELEVATION_SEC_PER_GAIN_PER_KM).replace(".", ",")} s/km per ogni metro di D+ per km.`}
        </p>
        {state.thresholdTests.length > 0 ? (
          <ul className="mt-3 space-y-1 text-xs text-zinc-500">
            {state.thresholdTests.map((t) => (
              <li key={t.date}>
                {shortDate(t.date)}: {t.method === "5k" && t.fiveKTimeSec ? `5 km in ${formatDuration(t.fiveKTimeSec)}, ${t.fiveKAvgHr} bpm → ` : t.method === "20min" && t.twentyMin ? `20' a ${formatPace(t.twentyMin.paceSecPerKm)}/km, ${t.twentyMin.avgHr} bpm${t.twentyMin.elevationGainM ? `, D+ ${t.twentyMin.elevationGainM} m` : ""} → ` : ""}LTHR {t.last20AvgHr} bpm · soglia {formatPace(t.last20PaceSecPerKm)}/km{t.twentyMin?.reliability === "bassa" ? " · provvisorio" : ""}{" "}
                <button type="button" className="font-semibold text-red-600" onClick={() => { if (window.confirm("Eliminare questo test? Zone e ritmi tornano a quelli del test precedente.")) { updateState((st) => removeThresholdTest(st, t.date)); setDone(undefined); setResult(undefined); } }}>Elimina</button>
              </li>
            ))}
          </ul>
        ) : null}
      </Section>
  );
}

function HalfTest({ state, today }: { state: AppState; today: string }) {
  const [time, setTime] = useState(state.halfResult ? formatDuration(state.halfResult.timeSec) : "");
  const [error, setError] = useState<string>();
  const advice = state.halfResult ? halfAdvice(state.halfResult.timeSec) : undefined;
  return (
    <Section title="Roma-Ostia (mezza di prova) · 28 febbraio" icon={<IconRuns className="h-5 w-5" />} tint="bg-rose-500">
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const sec = parseDuration(time);
          if (!sec) return setError("Tempo non valido: usa h:mm:ss (es. 1:52:30).");
          setError(undefined);
          updateState((s) => recordHalf(s, { date: today, timeSec: sec }));
        }}>
          <Field label="Tempo ufficiale" hint={`Checkpoint: ≤ ${formatDuration(HALF_CHECKPOINT_SEC)} = sub 4 realistico.`}><TimeInput value={time} onChange={setTime} placeholder="0:00:00" /></Field>
          {error ? <p role="alert" className="text-sm font-medium text-red-600">{error}</p> : null}
          <button type="submit" className={`${btnSecondary} w-full`}>Valuta il checkpoint</button>
        </form>
        {advice ? <div className="mt-3"><AdviceList advices={[advice]} /></div> : null}
      </Section>
  );
}

function Backup({ state }: { state: AppState }) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string>();
  return (
    <Section title="Backup manuale" icon={<IconDumbbell className="h-5 w-5" />} tint="bg-indigo-500">
        <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">I dati sono salvati su questo dispositivo. Esporta un backup ogni tanto (e prima di cambiare telefono o cancellare i dati di Safari).</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={btnSecondary} onClick={async () => {
            const data = exportBackup(state);
            try { await navigator.clipboard.writeText(data); setMsg("Copiato negli appunti: incollalo in Note."); } catch { setText(data); setMsg("Copia il testo qui sotto."); }
          }}>Copia backup</button>
          <button type="button" className={btnSecondary} onClick={() => {
            const url = URL.createObjectURL(new Blob([exportBackup(state)], { type: "application/json" }));
            const a = document.createElement("a");
            a.href = url; a.download = `coach-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
            URL.revokeObjectURL(url);
          }}>Scarica file</button>
        </div>
        <Field label="Ripristina da backup (incolla il testo)">
          <textarea rows={3} className={`${inputCls} mt-2`} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <button type="button" className={`${btnSecondary} mt-2 w-full`} onClick={() => {
          const r = importBackup(text);
          if (!r.ok) return setMsg(r.error);
          if (window.confirm("Sostituire i dati attuali con il backup?")) { replaceState(r.state); setMsg("Backup ripristinato."); setText(""); }
        }}>Ripristina</button>
        {msg ? <p className="mt-2 text-sm">{msg}</p> : null}
      </Section>
  );
}

function Tools({ simDate, today }: { simDate?: string; today: string }) {
  const [d, setD] = useState(simDate ?? today);
  return (
    <Section title="Strumenti per provare l&apos;app" icon={<IconInfo className="h-5 w-5" />} tint="bg-zinc-500">
        <p className="mb-2 text-sm font-medium">Simula la data (per provare l&apos;app in un&apos;altra settimana)</p>
        <div className="flex gap-2">
          <input type="date" className={inputCls} value={d} onChange={(e) => setD(e.target.value)} />
          <button type="button" className={btnSecondary} onClick={() => setSimDate(d)}>Applica</button>
        </div>
        {simDate ? <button type="button" className={`${btnSecondary} mt-2 w-full`} onClick={() => setSimDate(undefined)}>Torna alla data reale</button> : null}
        <button type="button" className={`${btnDanger} mt-4 w-full`} onClick={() => {
          if (window.confirm("Cancellare TUTTI i dati (corse, check-in, test, checklist)? Fai prima un backup.")) { replaceState(initialState()); setSimDate(undefined); }
        }}>Cancella tutti i dati</button>
      </Section>
  );
}

