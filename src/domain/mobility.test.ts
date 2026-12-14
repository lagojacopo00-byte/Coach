import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MOBILITY_ROUTINES, routineSeconds } from "./mobility";

describe("mobilità", () => {
  it("3 routine da 9–13 minuti", () => {
    expect(MOBILITY_ROUTINES).toHaveLength(3);
    for (const r of MOBILITY_ROUTINES) {
      const min = routineSeconds(r) / 60;
      expect(min).toBeGreaterThanOrEqual(9);
      expect(min).toBeLessThanOrEqual(13);
    }
  });
  it("ogni esercizio ha le due foto in public/mobility", () => {
    for (const r of MOBILITY_ROUTINES)
      for (const s of r.steps) for (const n of [0, 1]) expect(existsSync(`public/mobility/${s.pose}/${n}.jpg`), `${s.pose}/${n}`).toBe(true);
  });
});

import { schedule, totalSeconds } from "./mobility";
describe("cronoprogramma", () => {
  it("10\" di preparazione prima di ogni esercizio, poi la tenuta (doppia se per lato)", () => {
    const r = MOBILITY_ROUTINES[0];
    const s = schedule(r);
    expect(s[0]).toMatchObject({ stepIndex: 0, side: "destro", from: 10, to: 70 });
    expect(s[1]).toMatchObject({ stepIndex: 0, side: "sinistro", from: 70, to: 130 });
    expect(s[2]).toMatchObject({ stepIndex: 1, from: 140, to: 230 });
    expect(totalSeconds(r)).toBe(s.at(-1)!.to);
  });
});
