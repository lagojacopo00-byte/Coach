"use client";

import Link from "next/link";
import { useState } from "react";
import { updateState } from "../data/store";
import { formatDuration, formatPaceOrDash, KIND_SHORT, shortDate, WEEKDAY_LABEL } from "../domain/guidance";
import { removeRun, type AppState } from "../domain/state";
import { groupByWeek } from "../domain/stats";
import { paceOf } from "../domain/summary";
import type { Run } from "../domain/types";
import { weekdayOf } from "../domain/week";
import { KIND_STYLE } from "./kind-style";
import { RunForm } from "./run-form";
import { Sheet } from "./sheet";
import { btnDanger, Card, CheckBadge, PageTitle } from "./ui";
import { WithCoach } from "./with-coach";

const km1 = (n: number) => `${n.toFixed(1).replace(".", ",")} km`;

export function TutteLeCorseView() {
  return <WithCoach>{({ state, today }) => <Content state={state} today={today} />}</WithCoach>;
}

function Content({ state, today }: { state: AppState; today: string }) {
  const [editing, setEditing] = useState<Run | undefined>();
  const groups = groupByWeek([...state.runs].filter((r) => r.date <= today).sort((a, b) => b.date.localeCompare(a.date)));
  return (
    <>
      <PageTitle sub={`${state.runs.length} ${state.runs.length === 1 ? "corsa" : "corse"} registrate`}>Tutte le corse</PageTitle>
      <Link href="/corsa" className="mb-3 inline-block text-sm text-zinc-500 underline">← Corse</Link>
      {groups.length === 0 ? (
        <Card>Ancora nessuna corsa registrata.</Card>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.monday}>
              <div className="mb-1.5 flex items-baseline justify-between px-1 text-sm">
                <span className="font-semibold">{g.planIndex !== undefined ? `Settimana ${g.planIndex}` : `Settimana del ${shortDate(g.monday)}`}</span>
                <span className="text-zinc-500">{km1(g.items.reduce((s, r) => s + r.km, 0))}</span>
              </div>
              <ul className="space-y-2">
                {g.items.map((r) => (
                  <RunRow key={r.id} run={r} onOpen={() => setEditing(r)} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {editing ? (
        <Sheet title={`Corsa del ${shortDate(editing.date)}`} onClose={() => setEditing(undefined)}>
          <RunForm existing={editing} date={editing.date} defaultKind={editing.kind} dateEditable onSaved={() => setEditing(undefined)} onCancel={() => setEditing(undefined)} />
          <button
            type="button"
            className={`${btnDanger} mt-3 w-full`}
            onClick={() => {
              if (window.confirm("Eliminare questa corsa?")) {
                updateState((s) => removeRun(s, editing.id));
                setEditing(undefined);
              }
            }}
          >
            Elimina corsa
          </button>
        </Sheet>
      ) : null}
    </>
  );
}

function RunRow({ run, onOpen }: { run: Run; onOpen: () => void }) {
  const style = KIND_STYLE[run.kind];
  const pace = paceOf(run);
  const bits = [
    run.durationSec > 0 ? formatDuration(run.durationSec) : undefined,
    pace ? `${formatPaceOrDash(pace)}/km` : undefined,
    run.avgHr ? `${run.avgHr} bpm` : undefined,
    run.elevationGainM ? `D+ ${run.elevationGainM} m` : undefined,
  ].filter(Boolean);
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-stretch gap-3 rounded-xl border border-zinc-200 bg-white p-0 text-left active:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:active:bg-zinc-800">
        <span className={`w-2 shrink-0 rounded-l-xl ${style.bar}`} aria-hidden />
        <span className="flex flex-1 items-center justify-between gap-2 py-2.5 pr-3">
          <span className="min-w-0">
            <span className="block text-xs text-zinc-500">{WEEKDAY_LABEL[weekdayOf(run.date)]} {shortDate(run.date)}</span>
            <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold ${style.cell}`}>{KIND_SHORT[run.kind]}</span>
            {bits.length > 0 ? <span className="mt-0.5 block truncate text-xs text-zinc-500">{bits.join(" · ")}</span> : <span className="mt-0.5 block text-xs text-zinc-500">senza km e tempo</span>}
          </span>
          <span className="shrink-0 text-right">
            {run.km > 0 ? (
              <span className="text-2xl font-bold tabular-nums">{run.km.toFixed(1).replace(".", ",")}<span className="ml-0.5 text-sm font-medium text-zinc-500">km</span></span>
            ) : (
              <CheckBadge />
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

