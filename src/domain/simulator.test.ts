import { describe, expect, it } from "vitest";
import { marathonVsTarget, riegel, simulate } from "./simulator";

describe("simulatore", () => {
  it("dal ritmo: tutte le distanze a ritmo costante", () => {
    const r = simulate({ mode: "pace", paceSecPerKm: 341 });
    expect(r.map((x) => x.id)).toEqual(["5k", "10k", "half", "marathon"]);
    expect(r[3].timeSec).toBeCloseTo(341 * 42.195, 5);
    expect(r[0].cautiousSec).toBeUndefined();
    expect(Math.round(marathonVsTarget(r[3].timeSec))).toBeLessThan(0); // 5:41 → 3:59:5x
  });
  it("Riegel: un 5 km in 25:00 vale circa 52:10 sui 10 km", () => {
    expect(Math.round(riegel(5, 1500, 10))).toBe(Math.round(1500 * Math.pow(2, 1.06)));
  });
  it("da un tempo: lo stesso tempo sulla stessa distanza resta invariato", () => {
    const r = simulate({ mode: "time", distanceKm: 10, timeSec: 3000 });
    expect(r[1].timeSec).toBeCloseTo(3000, 5);
    expect(r[1].cautiousSec).toBeUndefined();
  });
  it("la stima prudente c'è solo per mezza e maratona e non è più veloce", () => {
    const r = simulate({ mode: "time", distanceKm: 5, timeSec: 1500 });
    expect(r[0].cautiousSec).toBeUndefined();
    expect(r[1].cautiousSec).toBeUndefined();
    for (const x of [r[2], r[3]]) expect(x.cautiousSec!).toBeGreaterThan(x.timeSec);
  });
  it("valori non validi lanciano", () => {
    expect(() => riegel(0, 100, 10)).toThrow(RangeError);
    expect(() => simulate({ mode: "pace", paceSecPerKm: 0 })).toThrow(RangeError);
  });
});
