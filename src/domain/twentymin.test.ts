import { describe, expect, it } from "vitest";
import { PLAN_WEEKS } from "./plan.seed";
import { estimateFromTwentyMin, validateTwentyMinTest } from "./rules";
import { addSkip, initialState, recordTwentyMinTest, saveGymLog } from "./state";
import { weekView } from "./views";

const W2 = PLAN_WEEKS[2]; // 7–13 dic
const today = "2026-12-09";

describe("test da 20' con dislivello", () => {
  it("in piano: soglia = ritmo +5%, LTHR = 95% della FC", () => {
    const e = estimateFromTwentyMin({ avgHr: 170, paceSecPerKm: 300 });
    expect(e.input).toEqual({ last20AvgHr: Math.round(170 * 0.95), last20PaceSecPerKm: 315 });
    expect(e.reliability).toBe("alta");
    expect(e.notes).toEqual([]);
  });
  it("il dislivello toglie secondi al ritmo, con un tetto", () => {
    const flat = estimateFromTwentyMin({ avgHr: 170, paceSecPerKm: 330 });
    const hilly = estimateFromTwentyMin({ avgHr: 170, paceSecPerKm: 330, elevationGainM: 60 });
    expect(hilly.correctedPaceSecPerKm).toBeLessThan(330);
    expect(hilly.input.last20PaceSecPerKm).toBeLessThan(flat.input.last20PaceSecPerKm);
    expect(hilly.notes.join(" ")).toMatch(/dislivello/);
    const extreme = estimateFromTwentyMin({ avgHr: 170, paceSecPerKm: 330, elevationGainM: 400 });
    expect(extreme.reliability).toBe("bassa");
    expect(330 - extreme.correctedPaceSecPerKm).toBeLessThanOrEqual(30);
  });
  it("valori non plausibili", () => {
    expect(validateTwentyMinTest({ avgHr: 50, paceSecPerKm: 330 })).toMatch(/FC/);
    expect(validateTwentyMinTest({ avgHr: 170, paceSecPerKm: 100 })).toMatch(/Passo/);
    expect(validateTwentyMinTest({ avgHr: 170, paceSecPerKm: 330, elevationGainM: -1 })).toMatch(/Dislivello/);
  });
  it("si registra, aggiorna il profilo e lo storico", () => {
    const r = recordTwentyMinTest(initialState(), { date: today, avgHr: 172, paceSecPerKm: 330, elevationGainM: 40 });
    expect(r.state.profile.lthr).toBe(r.recalculation.lthr);
    expect(r.state.thresholdTests[0]).toMatchObject({ date: today, method: "20min", twentyMin: { avgHr: 172, paceSecPerKm: 330 } });
  });
});

describe("allenamento non fatto, anche in palestra", () => {
  it("la palestra segnata non fatta è 'skipped'", () => {
    const s = addSkip(initialState(), { date: "2026-12-09", reason: "stanco" });
    const st = weekView(s, W2, today).summary.statuses.find((x) => x.session.weekday === "mer")!;
    expect(st.session.kind).toBe("gym");
    expect(st.state).toBe("skipped");
  });
  it("se poi la palestra si fa, il 'non fatto' cade", () => {
    let s = addSkip(initialState(), { date: "2026-12-09" });
    s = saveGymLog(s, { id: "g", date: "2026-12-09", workoutId: "B", entries: [{ exerciseId: "rdl", name: "x", sets: [{ weightKg: 40, reps: 5 }] }] });
    expect(s.skips).toEqual([]);
  });
  it("i km previsti restano quelli del programma se salti, sposti o aggiungi la easy", () => {
    const base = weekView(initialState(), W2, today).plannedKm;
    let s = addSkip(initialState(), { date: "2026-12-10" });
    expect(weekView(s, W2, today).plannedKm).toBe(base);
    expect(weekView(s, W2, today).summary.plannedKm).toBe(base);
    s = { ...s, gymEasies: [{ weekIndex: 2, weekday: "mer", durationMin: 40 }] };
    expect(weekView(s, W2, today).plannedKm).toBe(base);
  });
});

import { removeThresholdTest, recordFiveKTest } from "./state";

describe("test da rifare", () => {
  it("il primo test si elimina: il profilo torna al test precedente o senza zone", () => {
    const a = recordFiveKTest(initialState(), { date: "2026-12-01", timeSec: 1500, avgHr: 170 });
    const b = recordTwentyMinTest(a.state, { date: today, avgHr: 150, paceSecPerKm: 360 });
    expect(b.state.profile.lthr).toBe(b.recalculation.lthr);
    const back = removeThresholdTest(b.state, today);
    expect(back.thresholdTests).toHaveLength(1);
    expect(back.profile.lthr).toBe(a.recalculation.lthr);
    expect(back.profile.thresholdPaceSecPerKm).toBe(a.recalculation.thresholdPaceSecPerKm);
    const none = removeThresholdTest(back, "2026-12-01");
    expect(none.profile.lthr).toBeUndefined();
    expect(none.profile.thresholdPaceSecPerKm).toBeUndefined();
    expect(removeThresholdTest(none, "2026-12-01")).toBe(none);
  });
  it("il test di controllo è nella settimana 9 (scarico), tra un mesetto e mezzo: niente test la prossima settimana", () => {
    expect(PLAN_WEEKS[3].sessions.some((x) => x.kind === "threshold_test")).toBe(false);
    expect(PLAN_WEEKS[3].sessions.find((x) => x.weekday === "mar")?.description).toMatch(/4×1000/);
    expect(PLAN_WEEKS[9].sessions.find((x) => x.weekday === "mar")).toMatchObject({ kind: "threshold_test" });
  });
});

import { setLthr } from "./state";
import { hrZones } from "./zones";

describe("LTHR a mano", () => {
  it("sostituisce quella del test, tiene il ritmo di soglia e ricalcola le zone", () => {
    const r = recordTwentyMinTest(initialState(), { date: today, avgHr: 172, paceSecPerKm: 330 });
    const s = setLthr(r.state, 172);
    expect(s.profile.lthr).toBe(172);
    expect(s.profile.thresholdPaceSecPerKm).toBe(r.recalculation.thresholdPaceSecPerKm);
    expect(hrZones(172)[4].min).toBe(171);
  });
  it("valori assurdi rifiutati", () => {
    expect(() => setLthr(initialState(), 80)).toThrow(RangeError);
    expect(() => setLthr(initialState(), 170.5)).toThrow(RangeError);
  });
  it("la Z2 è larga almeno 10 bpm a partire da LTHR 160", () => {
    for (const l of [160, 163, 170, 175]) {
      const z2 = hrZones(l)[1];
      expect((z2.max ?? 0) - z2.min).toBeGreaterThanOrEqual(10);
    }
  });
});
