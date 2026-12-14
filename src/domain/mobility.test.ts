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
