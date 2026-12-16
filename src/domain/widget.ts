import { KIND_LABEL, sessionBrief } from "./guidance";
import { workoutFor } from "./gym";
import { gymPlanOf, type AppState } from "./state";
import type { IsoDate } from "./types";
import { PLAN_WEEKS } from "./plan.seed";
import { weekView, type WeekView } from "./views";
import { addDays, daysToRace, weekForDate } from "./week";

/** Dati per il widget dell'iPhone: oggi e i prossimi giorni + gli anelli della settimana. Poco e senza dati di salute. */

export interface WidgetDay {
  title: string;
  detail?: string;
  done: boolean;
  rest?: boolean;
}

export interface WidgetRing {
  label: string;
  done: number;
  planned: number;
  from: string;
  to: string;
}

export interface WidgetPayload {
  v: 1;
  today: IsoDate;
  daysToRace: number;
  weekIndex?: number;
  rings: WidgetRing[];
  days: Record<IsoDate, WidgetDay>;
}

const DAYS_AHEAD = 7;

export function widgetPayload(state: AppState, today: IsoDate): WidgetPayload {
  const plan = gymPlanOf(state);
  // Una vista per settimana (stessa settimana per più giorni).
  const cache = new Map<number, WeekView>();
  const weekOf = weekForDate;
  const viewOf = (index: number): WeekView | undefined => {
    const week = PLAN_WEEKS.find((w) => w.index === index);
    if (!week) return undefined;
    if (!cache.has(index)) cache.set(index, weekView(state, week, today));
    return cache.get(index);
  };
  const days: Record<IsoDate, WidgetDay> = {};
  for (let i = 0; i <= DAYS_AHEAD; i++) {
    const date = addDays(today, i);
    const week = weekOf(date);
    const st = week ? viewOf(week.index)?.summary.statuses.find((s) => s.date === date) : undefined;
    if (!st || st.session.kind === "rest") {
      days[date] = { title: "Riposo", done: false, rest: true };
      continue;
    }
    const s = st.session;
    const gymDone = s.kind === "gym" && state.gymLogs.some((l) => l.date === date);
    if (s.kind === "gym") {
      days[date] = { title: workoutFor(plan, s)?.name ?? KIND_LABEL.gym, done: gymDone };
      continue;
    }
    const brief = sessionBrief(s);
    const detail = [brief.main, brief.sub].filter(Boolean).join(" · ");
    days[date] = { title: KIND_LABEL[s.kind] ?? s.kind, ...(detail ? { detail } : {}), done: st.state === "done" };
  }

  const cur = weekOf(today);
  const wv = cur ? viewOf(cur.index) : undefined;
  const gymSessions = wv?.summary.statuses.filter((s) => s.session.kind === "gym") ?? [];
  const rings: WidgetRing[] = wv
    ? [
        { label: "Km", done: wv.actualKm, planned: wv.plannedKm, from: "#ff375f", to: "#ff9f0a" },
        { label: "Corse", done: wv.summary.doneRuns, planned: wv.summary.plannedRuns, from: "#30d158", to: "#a8e063" },
        { label: "Palestra", done: gymSessions.filter((s) => state.gymLogs.some((l) => l.date === s.date)).length, planned: gymSessions.length, from: "#0a84ff", to: "#64d2ff" },
      ]
    : [];
  return { v: 1, today, daysToRace: Math.max(0, daysToRace(today)), ...(cur ? { weekIndex: cur.index } : {}), rings, days };
}
