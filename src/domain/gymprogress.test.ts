import { describe, expect, it } from "vitest";
import { defaultGymPlan, gymContext, type GymLog } from "./gym";
import { deloadWeight, legsFatigue, prescribe } from "./gymprogress";
import { PLAN_WEEKS } from "./plan.seed";
import { addCheckIn, addRun, initialState } from "./state";
import { weekForDate } from "./week";

const plan = defaultGymPlan().flatMap((w) => w.exercises);
const ex = (id: string) => plan.find((e) => e.id === id)!;
const log = (date: string, id: string, sets: Array<[number, number]>): GymLog => ({
  id: `g-${date}-${id}`,
  date,
  workoutId: "A",
  entries: [{ exerciseId: id, name: id, sets: sets.map(([weightKg, reps]) => ({ weightKg, reps })) }],
});
// Tre allenamenti nelle ultime 3 settimane = "continuità": il volume può salire.
const filler = ["2026-12-21", "2026-12-23", "2026-12-28"].map((d) => log(d, "tirata", [[30, 8]]));
const date = "2027-01-04"; // lunedì, settimana 6 (non di scarico, qualità non dura)
const run = (d = date, logs: GymLog[] = [], state = initialState()) => {
  const week = weekForDate(d);
  return { ctx: gymContext(week, { logs, date: d }), fatigue: legsFatigue(state, d), logs };
};
const rx = (id: string, logs: GymLog[], d = date, state = initialState()) => {
  const all = [...filler, ...logs];
  const { ctx, fatigue } = run(d, all, state);
  return prescribe(ex(id), ctx, fatigue, all, d);
};

describe("proposta a onde: più peso, meno ripetizioni, una serie in più", () => {
  it("3 serie da 5 a 100 kg di squat → 4 serie da 3 a 105 kg", () => {
    const p = rx("squat", [log("2026-12-28", "squat", [[100, 5], [100, 5], [100, 5]])]);
    expect(p).toMatchObject({ kind: "increase", sets: 4, reps: 3, weightKg: 105 });
    expect(p.text).toMatch(/4 × 3 a 105 kg/);
  });
  it("non avendo chiuso tutto a 5 resta lo stesso peso e le stesse serie", () => {
    const p = rx("squat", [log("2026-12-28", "squat", [[100, 5], [100, 4], [100, 4]])]);
    expect(p).toMatchObject({ kind: "repeat", sets: 3, reps: 5, weightKg: 100 });
  });
  it("dopo 4×3 a 105 si cerca di salire a 5 ripetizioni sulle 4 serie", () => {
    const p = rx("squat", [log("2026-12-28", "squat", [[105, 3], [105, 3], [105, 3], [105, 3]])]);
    expect(p).toMatchObject({ kind: "repeat", sets: 4, reps: 5, weightKg: 105 });
  });
  it("chiuso 4×5 a 105: 110 kg e 5 serie; poi le serie restano al tetto", () => {
    const a = rx("squat", [log("2026-12-28", "squat", [[105, 5], [105, 5], [105, 5], [105, 5]])]);
    expect(a).toMatchObject({ kind: "increase", sets: 5, reps: 3, weightKg: 110 });
    const b = rx("squat", [log("2026-12-28", "squat", [[110, 5], [110, 5], [110, 5], [110, 5], [110, 5]])]);
    expect(b).toMatchObject({ kind: "increase", sets: 5, weightKg: 115 });
  });
  it("senza continuità (pochi allenamenti) sale il peso ma non le serie", () => {
    const logs = [log("2026-12-28", "squat", [[100, 5], [100, 5], [100, 5]])];
    const { ctx, fatigue } = run(date, logs);
    expect(prescribe(ex("squat"), ctx, fatigue, logs, date)).toMatchObject({ kind: "increase", sets: 3, weightKg: 105 });
  });
  it("prima volta: nessun peso proposto", () => {
    const p = rx("squat", []);
    expect(p.kind).toBe("first");
    expect(p.weightKg).toBeUndefined();
  });
  it("gli esercizi senza onde (panca) usano la doppia progressione e le serie del coach", () => {
    const p = rx("panca", [log("2026-12-28", "panca", [[40, 8], [40, 8], [40, 8]])]);
    expect(p).toMatchObject({ kind: "increase", weightKg: 42.5, reps: 6 });
    expect(p.sets).toBe(4); // +1 dalla settimana 5
  });
});

describe("la fatica della corsa frena le gambe", () => {
  const done = [log("2026-12-28", "squat", [[100, 5], [100, 5], [100, 5]])];
  it("gambe pesanti una volta: sale il peso ma non le serie", () => {
    const s = addCheckIn(initialState(), { date: "2027-01-02", pain: 0, heavyLegs: true });
    expect(legsFatigue(s, date).level).toBe("moderate");
    expect(rx("squat", done, date, s)).toMatchObject({ kind: "increase", sets: 3, weightKg: 105 });
  });
  it("gambe pesanti due volte o dolore alla tibia: non si sale", () => {
    let s = addCheckIn(initialState(), { date: "2027-01-01", pain: 0, heavyLegs: true });
    s = addCheckIn(s, { date: "2027-01-02", pain: 0, heavyLegs: true });
    expect(legsFatigue(s, date).level).toBe("high");
    expect(rx("squat", done, date, s)).toMatchObject({ kind: "hold", sets: 3, weightKg: 100 });
    const pain = addCheckIn(initialState(), { date: "2027-01-02", pain: 3, painLocation: "tibia", painType: "diffuso" });
    expect(rx("rdl", [log("2026-12-28", "rdl", [[80, 6], [80, 6], [80, 6]])], date, pain).kind).toBe("hold");
  });
  it("la parte alta non è frenata dalla fatica delle gambe", () => {
    let s = addCheckIn(initialState(), { date: "2027-01-01", pain: 0, heavyLegs: true });
    s = addCheckIn(s, { date: "2027-01-02", pain: 0, heavyLegs: true });
    expect(rx("military", [log("2026-12-28", "military", [[30, 8], [30, 8], [30, 8], [30, 8]])], date, s).kind).toBe("increase");
  });
  it("crescita rapida dei km o lungo recente: solo il peso", () => {
    let s = addRun(initialState(), { id: "a", date: "2026-12-30", kind: "easy", km: 8, durationSec: 3000, pain: 0 });
    s = addRun(s, { id: "b", date: "2027-01-03", kind: "long", km: 21, durationSec: 7200, pain: 0 });
    const f = legsFatigue(s, date);
    expect(f.level).toBe("moderate");
    expect(f.reasons.join(" ")).toMatch(/lungo/);
  });
  it("senza segnali la fatica è ok", () => {
    expect(legsFatigue(initialState(), date)).toEqual({ level: "ok", reasons: [] });
  });
});

describe("scarico, tapering, qualità dura", () => {
  const deloadWeek = PLAN_WEEKS.find((w) => w.deload && w.index === 4)!; // 21–27 dic
  const dDel = deloadWeek.start;
  it("scarico: −10% e una serie in meno, stesse ripetizioni", () => {
    const logs = [log("2026-12-14", "squat", [[100, 5], [100, 5], [100, 5], [100, 5]])];
    const p = rx("squat", logs, dDel);
    expect(p).toMatchObject({ kind: "deload", sets: 3, reps: 5, weightKg: 90 });
    expect(p.text).toMatch(/Scarico: 3 × 5 a 90 kg/);
  });
  it("dopo lo scarico si riparte dal carico vero, non da quello leggero", () => {
    const logs = [log("2026-12-14", "squat", [[100, 5], [100, 5], [100, 5], [100, 5]]), log("2026-12-21", "squat", [[90, 5], [90, 5], [90, 5]])];
    const p = rx("squat", logs, "2026-12-28");
    expect(p.weightKg).toBe(105);
  });
  it("arrotondamento del carico di scarico: sempre sotto il carico pieno", () => {
    expect(deloadWeight(100, 5)).toBe(90);
    expect(deloadWeight(40, 2.5)).toBe(35);
    expect(deloadWeight(10, 2.5)).toBe(7.5);
    expect(deloadWeight(20, 1)).toBe(18);
    expect(deloadWeight(0, 2.5)).toBe(0);
  });
  it("tapering: gambe dimezzate e senza aumenti", () => {
    const d = PLAN_WEEKS[14].start;
    const logs = [log("2027-02-22", "squat", [[110, 5], [110, 5], [110, 5], [110, 5]])];
    expect(rx("squat", logs, d)).toMatchObject({ kind: "hold", sets: 2, weightKg: 110 });
  });
  it("settimana con qualità dura: squat a 2 serie, niente aumento", () => {
    const d = PLAN_WEEKS[10].start;
    const logs = [log("2027-01-18", "squat", [[110, 5], [110, 5], [110, 5], [110, 5]])];
    expect(rx("squat", logs, d)).toMatchObject({ kind: "hold", sets: 2, weightKg: 110 });
  });
});
