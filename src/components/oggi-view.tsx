"use client";

import Link from "next/link";
import { useState } from "react";
import { KIND_LABEL, sessionBrief, shortDate, WEEKDAY_LABEL } from "../domain/guidance";
import { PHASES } from "../domain/plan.seed";
import { updateState } from "../data/store";
import { whyNotMerge, whyNotSwap } from "../domain/moves";
import { mergeDay, moveDay, resetWeekMoves, undoLastMove } from "../domain/state";
import { isRunSession, type SessionStatus } from "../domain/summary";
import { todayView, weekView } from "../domain/views";
import { nextWeek, weekdayOf } from "../domain/week";
import { Rings, RingsLegend, type RingSpec } from "./rings";
import { WeekList } from "./week-list";
import { IconChevron, IconX } from "./icons";
import { KIND_STYLE } from "./kind-style";
import { Logo } from "./logo";
import { SessionPanel } from "./session-panel";
import { Sheet } from "./sheet";
import { AdviceList, Card, CheckBadge, Pill } from "./ui";
import { WithCoach } from "./with-coach";

function DayRow({ status, done, adjusted, onOpen }: { status: SessionStatus; done: boolean; adjusted: boolean; onOpen: () => void }) {
  const { session, date, state } = status;
  const brief = sessionBrief(session);
  const style = KIND_STYLE[session.kind];
  const muted = session.kind === "gym" || session.kind === "rest";
  const isToday = state === "today";
  const missed = (isRunSession(session) && state === "missed") || state === "skipped";
  return (
      <button
        type="button"
        onClick={onOpen}
        className={`flex w-full items-stretch gap-3 rounded-xl border bg-white p-0 text-left active:bg-zinc-50 dark:bg-zinc-900 dark:active:bg-zinc-800 ${isToday ? "border-orange-500 ring-1 ring-orange-500" : "border-zinc-200 dark:border-zinc-800"} ${muted && !done ? "opacity-70" : ""}`}
      >
        {session.kind === "gym" && status.addon ? (
          <span className="flex w-2 shrink-0 flex-col overflow-hidden rounded-l-xl" aria-hidden>
            <span className={`flex-1 ${KIND_STYLE.gym.bar}`} />
            <span className={`flex-1 ${KIND_STYLE.easy.bar}`} />
          </span>
        ) : (
          <span className={`w-2 shrink-0 rounded-l-xl ${style.bar}`} aria-hidden />
        )}
        <span className="flex-1 py-2.5">
          <span className="block text-xs text-zinc-500">
            {WEEKDAY_LABEL[session.weekday]} {shortDate(date)}
            {isToday ? " · oggi" : ""}
            {adjusted ? " · cambiata dal coach" : ""}
            {session.optional ? " · facoltativa" : ""}
            {session.from && session.from !== session.weekday ? " · spostata" : ""}
          </span>
          <span className="block font-semibold">
            {KIND_LABEL[session.kind]}
            {brief.main ? <span className="ml-1.5">{brief.main}</span> : null}
            {brief.sub ? <span className="ml-1.5 text-sm font-normal text-zinc-500">{brief.sub}</span> : null}
          </span>
        </span>
        <span className="flex min-w-12 items-center justify-center pr-2 text-zinc-400">
          {done ? (
            <CheckBadge />
          ) : missed ? (
            <span role="img" aria-label="Non fatta" className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-200">
              <IconX className="h-4 w-4" />
            </span>
          ) : isToday && isRunSession(session) ? (
            <Pill tone="accent">Registra</Pill>
          ) : (
            <IconChevron className="h-4 w-4" />
          )}
        </span>
      </button>
  );
}

function WeekRings({ rings }: { rings: RingSpec[] }) {
  return (
    <Card className="mt-3 flex items-center gap-5">
      <Rings rings={rings} className="h-32 w-32 shrink-0" />
      <div className="min-w-0 flex-1">
        <RingsLegend rings={rings} />
        <Link href="/settimane" className="mt-3 inline-block text-sm font-medium text-orange-600 dark:text-orange-400">tutte le settimane</Link>
      </div>
    </Card>
  );
}

export function OggiView() {
  const [open, setOpen] = useState<string | undefined>();
  const [note, setNote] = useState<{ text: string; undo?: { weekIndex: number } } | undefined>();
  // Easy trascinata su una palestra: scambio oppure stesso giorno?
  const [ask, setAsk] = useState<{ from: string; to: string } | undefined>();
  return (
    <WithCoach>
      {({ state, today, simDate }) => {
        const v = todayView(state, today);
        const displayWeek = v.week ?? nextWeek(today);
        const wv = v.week ? v.weekView : displayWeek ? weekView(state, displayWeek, today) : undefined;
        const statuses = wv?.summary.statuses ?? [];
        const adjustmentOn = (date: string) => wv?.effective.adjustments.find((a) => a.date === date);
        const phase = displayWeek ? PHASES.find((p) => p.id === displayWeek.phase) : undefined;
        const openStatus = statuses.find((s) => s.date === open);
        // Fatto: una corsa registrata, oppure (per la palestra) un allenamento salvato quel giorno.
        const isDone = (s: SessionStatus) =>
          s.session.kind === "gym" ? state.gymLogs.some((l) => l.date === s.date) && (!s.addon || s.addon.run !== undefined) : isRunSession(s.session) && s.state === "done";

        return (
          <>
            <header className="mb-4 flex items-center gap-3 pt-2">
              <Logo className="h-11 w-11 shrink-0" />
              <div>
                <h1 className="text-2xl font-bold leading-tight">{WEEKDAY_LABEL[weekdayOf(today)]} {shortDate(today)}</h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {v.week ? `Settimana ${v.week.index}${phase ? ` · ${phase.name}` : ""}` : displayWeek ? `Da domani: settimana ${displayWeek.index}` : "Piano concluso"}
                  {simDate ? " · data simulata" : ""}
                </p>
              </div>
            </header>

            {v.advices.length > 0 ? <div className="mb-3"><AdviceList advices={v.advices} /></div> : null}

            {wv ? (
              <>
                <WeekList
                  items={statuses.map((s) => ({
                    date: s.date,
                    movable: s.session.kind !== "rest" && !isDone(s),
                    content: <DayRow status={s} done={isDone(s)} adjusted={adjustmentOn(s.date) !== undefined} onOpen={() => setOpen(s.date)} />,
                  }))}
                  onBlocked={(date) => setNote({ text: statuses.find((x) => x.date === date)?.session.kind === "rest" ? "Il riposo non si sposta: sposta l'allenamento che vuoi mettere al suo posto." : "Questo giorno è già fatto: non si sposta." })}
                  onMove={(from, to) => {
                    if (!displayWeek) return;
                    const fromStatus = statuses.find((x) => x.date === from);
                    const ctx = { week: wv.effective.week, today, runs: state.runs, gymLogs: state.gymLogs, skips: state.skips };
                    // Una easy su un giorno di palestra: si può anche fare lo stesso giorno (palestra + easy).
                    if (whyNotMerge(ctx, weekdayOf(from), weekdayOf(to)) === undefined) {
                      setNote(undefined);
                      setAsk({ from, to });
                      return;
                    }
                    try {
                      updateState((st) => moveDay(st, displayWeek.index, weekdayOf(from), weekdayOf(to), today));
                      setNote({ text: `Spostato a ${WEEKDAY_LABEL[weekdayOf(to)].toLowerCase()}: ${fromStatus ? KIND_LABEL[fromStatus.session.kind] : "giorno"}.`, undo: { weekIndex: displayWeek.index } });
                    } catch (e) {
                      setNote({ text: e instanceof Error ? e.message : "Non si può spostare." });
                    }
                  }}
                />
                {ask && displayWeek ? (() => {
                  const fromS = statuses.find((x) => x.date === ask.from);
                  const toS = statuses.find((x) => x.date === ask.to);
                  const wf = weekdayOf(ask.from);
                  const wt = weekdayOf(ask.to);
                  const ctx = { week: wv.effective.week, today, runs: state.runs, gymLogs: state.gymLogs, skips: state.skips };
                  const swapOk = whyNotSwap(ctx, wf, wt) === undefined;
                  const idx = displayWeek.index;
                  return (
                    <Card className="mt-2 space-y-2">
                      <p className="font-semibold">{fromS ? KIND_LABEL[fromS.session.kind] : "Easy"} di {WEEKDAY_LABEL[wf].toLowerCase()} → {WEEKDAY_LABEL[wt].toLowerCase()}</p>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">{WEEKDAY_LABEL[wt]} c&apos;è {toS ? KIND_LABEL[toS.session.kind].toLowerCase() : "palestra"}. Come vuoi fare?</p>
                      <button
                        type="button"
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white active:bg-emerald-700"
                        onClick={() => {
                          try {
                            updateState((st) => mergeDay(st, idx, wf, wt));
                            setNote({ text: `${WEEKDAY_LABEL[wt]}: palestra + easy. ${WEEKDAY_LABEL[wf]} è libero.`, undo: { weekIndex: idx } });
                          } catch (e) {
                            setNote({ text: e instanceof Error ? e.message : "Non si può." });
                          }
                          setAsk(undefined);
                        }}
                      >
                        Stesso giorno: palestra + easy
                      </button>
                      {swapOk ? (
                        <button
                          type="button"
                          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-zinc-300 bg-white px-4 py-2 font-medium active:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900"
                          onClick={() => {
                            try {
                              updateState((st) => moveDay(st, idx, wf, wt, today));
                              setNote({ text: `Scambiati ${WEEKDAY_LABEL[wf].toLowerCase()} e ${WEEKDAY_LABEL[wt].toLowerCase()}.`, undo: { weekIndex: idx } });
                            } catch (e) {
                              setNote({ text: e instanceof Error ? e.message : "Non si può spostare." });
                            }
                            setAsk(undefined);
                          }}
                        >
                          Scambia i due giorni
                        </button>
                      ) : null}
                      <button type="button" className="w-full text-sm font-medium text-zinc-500" onClick={() => setAsk(undefined)}>Annulla</button>
                    </Card>
                  );
                })() : null}
                {note ? (
                  <p role="status" className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-zinc-100 px-3 py-2 text-sm dark:bg-zinc-800">
                    <span>{note.text}</span>
                    {note.undo ? (
                      <button type="button" className="shrink-0 font-semibold text-orange-600 dark:text-orange-400" onClick={() => { const w = note.undo!.weekIndex; updateState((st) => undoLastMove(st, w)); setNote({ text: "Spostamento annullato." }); }}>
                        Annulla
                      </button>
                    ) : null}
                  </p>
                ) : null}
                <WeekRings
                  rings={[
                    { label: "Km", done: wv.actualKm, planned: wv.plannedKm, from: "#ff375f", to: "#ff9f0a", text: `${wv.actualKm.toFixed(1).replace(".", ",")} / ${wv.plannedKm.toFixed(0)} km` },
                    { label: "Corse", done: wv.summary.doneRuns, planned: wv.summary.plannedRuns, from: "#30d158", to: "#a8e063", text: `${wv.summary.doneRuns} / ${wv.summary.plannedRuns} corse` },
                    {
                      label: "Palestra",
                      done: statuses.filter((s) => s.session.kind === "gym" && state.gymLogs.some((l) => l.date === s.date)).length,
                      planned: statuses.filter((s) => s.session.kind === "gym").length,
                      from: "#0a84ff",
                      to: "#64d2ff",
                      text: `${statuses.filter((s) => s.session.kind === "gym" && state.gymLogs.some((l) => l.date === s.date)).length} / ${statuses.filter((s) => s.session.kind === "gym").length} palestra`,
                    },
                  ]}
                />
                {wv.effective.moves.length > 0 ? (
                  <p className="mt-2 text-center text-sm text-zinc-500">
                    Settimana modificata ·{" "}
                    <button type="button" className="font-medium text-orange-600 dark:text-orange-400" onClick={() => { if (displayWeek) { const w = displayWeek.index; updateState((st) => resetWeekMoves(st, w)); setNote(undefined); } }}>
                      torna al piano
                    </button>
                  </p>
                ) : null}
              </>
            ) : (
              <Card>
                <p className="font-semibold">Il piano è concluso.</p>
              </Card>
            )}

            {openStatus ? (
              <Sheet title={`${WEEKDAY_LABEL[openStatus.session.weekday]} ${shortDate(openStatus.date)}`} onClose={() => setOpen(undefined)}>
                <SessionPanel key={openStatus.date} status={openStatus} adjustment={adjustmentOn(openStatus.date)} state={state} today={today} onMoved={() => setOpen(undefined)} />
              </Sheet>
            ) : null}
          </>
        );
      }}
    </WithCoach>
  );
}
