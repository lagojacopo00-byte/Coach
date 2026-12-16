import { describe, expect, it } from "vitest";
import { closeStaleDrafts, initialState } from "./state";

const draft = (date: string, workoutId = "A") => ({ date, workoutId, rows: {}, notes: "" });

describe("closeStaleDrafts", () => {
  it("chiude le bozze di giorni passati e tiene quelle di oggi", () => {
    const s = { ...initialState(), gymDrafts: [draft("2026-12-15"), draft("2026-12-16", "B")] };
    const r = closeStaleDrafts(s, "2026-12-16");
    expect(r.gymDrafts.map((d) => d.workoutId)).toEqual(["B"]);
  });
  it("non tocca lo stato se non c'è nulla da chiudere", () => {
    const s = { ...initialState(), gymDrafts: [draft("2026-12-16")] };
    expect(closeStaleDrafts(s, "2026-12-16")).toBe(s);
  });
});
