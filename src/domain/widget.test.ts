import { describe, expect, it } from "vitest";
import { addRun, initialState } from "./state";
import { widgetPayload } from "./widget";

describe("dati del widget", () => {
  it("dà oggi e i 7 giorni dopo, con titolo e anelli della settimana", () => {
    const p = widgetPayload(initialState(), "2026-12-17");
    expect(Object.keys(p.days)).toHaveLength(8);
    expect(p.days["2026-12-17"].title).not.toBe("");
    expect(p.weekIndex).toBe(3);
    expect(p.rings.map((r) => r.label)).toEqual(["Km", "Corse", "Palestra"]);
    expect(p.daysToRace).toBe(87);
  });
  it("segna fatta la corsa registrata", () => {
    const base = widgetPayload(initialState(), "2026-12-17");
    expect(base.days["2026-12-17"].done).toBe(false);
    const s = addRun(initialState(), { id: "r", date: "2026-12-17", kind: "easy", km: 6, durationSec: 2000, pain: 0 });
    const p = widgetPayload(s, "2026-12-17");
    expect(p.days["2026-12-17"].done).toBe(true);
    expect(p.rings[0].done).toBeCloseTo(6, 5);
  });
  it("fuori dal piano non ci sono anelli e i giorni sono riposo", () => {
    const p = widgetPayload(initialState(), "2025-01-10");
    expect(p.rings).toEqual([]);
    expect(p.days["2025-01-10"]).toEqual({ title: "Riposo", done: false, rest: true });
  });
});
