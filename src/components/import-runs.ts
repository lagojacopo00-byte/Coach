import { updateState } from "../data/store";
import { addRun } from "../domain/state";
import { importSummary, planImport, type ImportedActivity } from "../domain/strava";
import { plannedRunKindOn } from "./run-form";

const TRAIL = ["TrailRun", "trail_running"];

/** Importa le attività nello stato (senza doppioni) e racconta cosa è successo. */
export function applyImportDetailed(activities: readonly ImportedActivity[]): { summary: string; added: number } {
  let summary = "";
  let added = 0;
  updateState((s) => {
    const plan = planImport(s.runs, activities, (a) => plannedRunKindOn(a.date) ?? (TRAIL.includes(a.sportType) ? "trail" : "easy"));
    summary = importSummary(plan);
    added = plan.toAdd.length;
    return plan.toAdd.reduce(addRun, s);
  });
  return { summary, added };
}

export function applyImport(activities: readonly ImportedActivity[]): string {
  return applyImportDetailed(activities).summary;
}
