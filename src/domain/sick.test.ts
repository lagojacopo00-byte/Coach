import { describe, expect, it } from "vitest";
import { illnessAdvice, markSick, recentIllness } from "./coach";
import { defaultGymPlan, gymContext } from "./gym";
import { legsFatigue, prescribe } from "./gymprogress";
import { PLAN_WEEKS } from "./plan.seed";
import { estimateFromTwentyMin, validateTwentyMinTest } from "./rules";
import { addRun, addSkip, clearFutureSick, initialState, recordTwentyMinTest, saveGymLog } from "./state";
import { weekView } from "./views";
import { weekForDate } from "./week";

const W2 = PLAN_WEEKS[2]; // 7–13 dic
const today = "2026-12-09"; // mercoledì

describe("test da 20' con dislivello e malattia", () => {
  it("in piano e sano: soglia = ritmo +5%, LTHR = 95% della FC", () => {
    const e = estimateFromTwentyMin({ avgHr: 170, paceSecPerKm: 300 });
    expect(e.input).toEqual({ last20AvgHr: Math.round(170 * 0.95), last20PaceSecPerKm: 315 });
    expect(e.reliability).toBe("alta");
    expect(e.notes).toEqual([]);
  });
  it("il dislivello toglie secondi al ritmo", () => {
    const flat = estimateFromTwentyMin({ avgHr: 170, paceSecPerKm: 330 });
    const hilly = estimateFromTwentyMin({ avgHr: 170, paceSecPerKm: 330, elevationGainM: 60 });
    expect(hilly.correctedPaceSecPerKm).toBeLessThan(330);
    expect(hilly.input.last20PaceSecPerKm).toBeLessThan(flat.input.last20PaceSecPerKm);
    expect(hilly.notes.join(" ")).toMatch(/dislivello/);
  });
  it("da malato: LTHR più bassa del 3% e affidabilità bassa", () => {
    const sano = estimateFromTwentyMin({ avgHr: 170, paceSecPerKm: 330 });
    const malato = estimateFromTwentyMin({ avgHr: 170, paceSecPerKm: 330, ill: true });
    expect(malato.input.last20AvgHr).toBeLessThan(sano.input.last20AvgHr);
    expect(malato.reliability).toBe("bassa");
    expect(malato.notes.join(" ")).toMatch(/male/);
  });
  it("dislivello molto alto: affidabilità bassa; la correzione ha un tetto", () => {
    const e = estimateFromTwentyMin({ avgHr: 170, paceSecPerKm: 330, elevationGainM: 400 });
    expect(e.reliability).toBe("bassa");
    expect(330 - e.correctedPaceSecPerKm).toBeLessThanOrEqual(30);
  });
  it("valori non plausibili", () => {
    expect(validateTwentyMinTest({ avgHr: 50, paceSecPerKm: 330 })).toMatch(/FC/);
    expect(validateTwentyMinTest({ avgHr: 170, paceSecPerKm: 100 })).toMatch(/Passo/);
    expect(validateTwentyMinTest({ avgHr: 170, paceSecPerKm: 330, elevationGainM: -1 })).toMatch(/Dislivello/);
  });
  it("si registra, aggiorna il profilo e lo storico", () => {
    const r = recordTwentyMinTest(initialState(), { date: today, avgHr: 172, paceSecPerKm: 330, elevationGainM: 40, ill: true });
    expect(r.state.profile.lthr).toBe(r.recalculation.lthr);
    expect(r.state.thresholdTests[0]).toMatchObject({ date: today, method: "20min", twentyMin: { reliability: "bassa", ill: true } });
    expect(r.reliability).toBe("bassa");
  });
});

describe("gestione settimana: allenamenti non fatti", () => {
  it("anche la palestra si segna non fatta, ed è 'skipped' nel riepilogo", () => {
    const s = addSkip(initialState(), { date: "2026-12-09", reason: "malattia" });
    const st = weekView(s, W2, today).summary.statuses.find((x) => x.session.weekday === "mer")!;
    expect(st.session.kind).toBe("gym");
    expect(st.state).toBe("skipped");
    expect(st.skip?.reason).toBe("malattia");
  });
  it("se poi la palestra si fa, il 'non fatto' cade", () => {
    let s = addSkip(initialState(), { date: "2026-12-09", reason: "malattia" });
    s = saveGymLog(s, { id: "g", date: "2026-12-09", workoutId: "B", entries: [{ exerciseId: "rdl", name: "x", sets: [{ weightKg: 40, reps: 5 }] }] });
    expect(s.skips).toEqual([]);
  });
  it("i km previsti restano quelli del programma anche se salti, sposti o aggiungi la easy", () => {
    const base = weekView(initialState(), W2, today).plannedKm;
    let s = addSkip(initialState(), { date: "2026-12-10", reason: "malattia" });
    expect(weekView(s, W2, today).plannedKm).toBe(base);
    expect(weekView(s, W2, today).summary.plannedKm).toBe(base);
    s = { ...s, gymEasies: [{ weekIndex: 2, weekday: "mer", durationMin: 40 }] };
    expect(weekView(s, W2, today).plannedKm).toBe(base);
  });
});

describe("Sto male", () => {
  it("segna non fatti gli allenamenti dei prossimi giorni, saltando il riposo e ciò che è fatto", () => {
    // mer 9 gym, gio 10 easy, ven 11 riposo, sab 12 riposo, dom 13 lungo
    const r = markSick(initialState(), today, 5);
    expect(r.skipped).toEqual(["2026-12-09", "2026-12-10", "2026-12-13"]);
    expect(r.state.skips.every((k) => k.reason === "malattia")).toBe(true);
    const done = addRun(initialState(), { id: "x", date: "2026-12-10", kind: "easy", km: 5, durationSec: 1800, pain: 0 });
    expect(markSick(done, today, 2).skipped).toEqual(["2026-12-09"]);
  });
  it("giorni da 1 a 14", () => {
    expect(() => markSick(initialState(), today, 0)).toThrow(RangeError);
    expect(() => markSick(initialState(), today, 15)).toThrow(RangeError);
  });
  it("'sto meglio' toglie i malattia da oggi in poi e lascia gli altri", () => {
    let s = markSick(initialState(), today, 3).state;
    s = addSkip(s, { date: "2026-12-08", reason: "impegni" });
    s = clearFutureSick(s, today);
    expect(s.skips).toEqual([{ date: "2026-12-08", reason: "impegni" }]);
  });
  it("R9: avviso per 7 giorni dopo l'ultima malattia, con rimando al medico", () => {
    const s = markSick(initialState(), today, 2).state;
    expect(recentIllness(s, "2026-12-15")).toBe("2026-12-10");
    const a = illnessAdvice(s, "2026-12-15")!;
    expect(a.rule).toBe("R9");
    expect(a.message).toMatch(/medico/);
    expect(illnessAdvice(s, "2026-12-18")).toBeUndefined();
    expect(illnessAdvice(initialState(), today)).toBeUndefined();
  });
});

describe("dopo la malattia i carichi non salgono", () => {
  it("anche la parte alta resta ferma per una settimana", () => {
    const plan = defaultGymPlan().flatMap((w) => w.exercises);
    const date = "2027-01-04";
    const logs = ["2026-12-21", "2026-12-23", "2026-12-28"].map((d) => ({ id: d, date: d, workoutId: "B", entries: [{ exerciseId: "military", name: "m", sets: [30, 30, 30, 30].map((w) => ({ weightKg: w, reps: 8 })) }] }));
    const ctx = gymContext(weekForDate(date), { logs, date });
    const sano = prescribe(plan.find((e) => e.id === "military")!, ctx, legsFatigue(initialState(), date), logs, date);
    expect(sano.kind).toBe("increase");
    const malato = addSkip(initialState(), { date: "2027-01-02", reason: "malattia" });
    const f = legsFatigue(malato, date);
    expect(f.illness).toBe(true);
    const p = prescribe(plan.find((e) => e.id === "military")!, ctx, f, logs, date);
    expect(p.kind).toBe("hold");
    expect(p.reasons.join(" ")).toMatch(/malattia/);
  });
});
