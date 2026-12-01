import { describe, expect, it } from "vitest";
import { attachAddons, GYM_EASY_MINUTES } from "./addon";
import { easyAddonWarnings, effectiveWeek } from "./coach";
import { sessionBrief } from "./guidance";
import { PLAN_WEEKS } from "./plan.seed";
import { addCheckIn, addGymEasy, addRun, initialState, moveDay, parseState, removeGymEasy, saveGymLog } from "./state";
import { plannedWeekKm } from "./summary";
import { weekView } from "./views";

const W2 = PLAN_WEEKS[3]; // 14–20 dic: lun palestra A, mar soglia, mer palestra B, gio easy, ven riposo, sab riposo, dom lungo
const mon = "2026-12-14";
const run = (date: string, km = 4.5) => ({ id: `r-${date}`, date, kind: "easy" as const, km, durationSec: 1800, pain: 0 });
const sessionOn = (s: ReturnType<typeof initialState>, wd: string, today = mon) => effectiveWeek(W2, s, today).week.sessions.find((x) => x.weekday === wd)!;

describe("easy abbinata alla palestra", () => {
  it("si attacca al giorno di palestra scelto e il riepilogo lo dice", () => {
    const s = addGymEasy(initialState(), 3, "lun", 30, mon);
    expect(s.gymEasies).toEqual([{ weekIndex: 3, weekday: "lun", durationMin: 30 }]);
    expect(sessionOn(s, "lun").easyAddon).toEqual({ durationMin: 30 });
    expect(sessionOn(s, "mer").easyAddon).toBeUndefined();
    expect(sessionBrief(sessionOn(s, "lun"))).toEqual({ main: "", sub: "+ easy 30'" });
  });
  it("non cambia il piano base né le altre settimane", () => {
    const before = JSON.stringify(PLAN_WEEKS);
    const s = addGymEasy(initialState(), 3, "lun", 30, mon);
    expect(JSON.stringify(PLAN_WEEKS)).toBe(before);
    expect(effectiveWeek(PLAN_WEEKS[4], s, mon).week.sessions.some((x) => x.easyAddon)).toBe(false);
  });
  it("conta nei km previsti della settimana (30' ≈ 4,3 km)", () => {
    const s = addGymEasy(initialState(), 3, "lun", 30, mon);
    const diff = plannedWeekKm(effectiveWeek(W2, s, mon).week) - plannedWeekKm(W2);
    expect(diff).toBeCloseTo((30 * 60) / 420, 2);
  });
  it("una per settimana: la seconda sostituisce la prima; le altre settimane sono indipendenti", () => {
    let s = addGymEasy(initialState(), 3, "lun", 30, mon);
    s = addGymEasy(s, 3, "mer", 40, mon);
    s = addGymEasy(s, 4, "lun", 20, "2026-12-21");
    expect(s.gymEasies).toEqual([{ weekIndex: 3, weekday: "mer", durationMin: 40 }, { weekIndex: 4, weekday: "lun", durationMin: 20 }]);
    expect(removeGymEasy(s, 3).gymEasies).toEqual([{ weekIndex: 4, weekday: "lun", durationMin: 20 }]);
  });
  it("si completa con una corsa registrata quel giorno: la settimana la conta come fatta", () => {
    let s = addGymEasy(initialState(), 3, "lun", 30, mon);
    let wv = weekView(s, W2, mon);
    const planned = wv.summary.plannedRuns;
    expect(wv.summary.statuses.find((x) => x.session.weekday === "lun")?.addon).toEqual({ durationMin: 30, run: undefined });
    s = addRun(s, run(mon));
    wv = weekView(s, W2, mon);
    expect(wv.summary.statuses.find((x) => x.session.weekday === "lun")?.addon?.run?.id).toBe(`r-${mon}`);
    expect(wv.summary.plannedRuns).toBe(planned);
    expect(wv.summary.doneRuns).toBe(1);
    expect(wv.summary.extraRuns).toEqual([]);
    expect(wv.actualKm).toBe(4.5);
  });
  it("senza easy abbinata, una corsa in un giorno di palestra resta una corsa extra", () => {
    const s = addRun(initialState(), run(mon));
    expect(weekView(s, W2, mon).summary.extraRuns).toHaveLength(1);
  });
  it("planned runs: +1 con l'easy abbinata", () => {
    const without = weekView(initialState(), W2, mon).summary.plannedRuns;
    expect(weekView(addGymEasy(initialState(), 3, "lun", 30, mon), W2, mon).summary.plannedRuns).toBe(without + 1);
  });
});

describe("addGymEasy: cosa non si può", () => {
  it("solo su un giorno di palestra", () => {
    expect(() => addGymEasy(initialState(), 3, "mar", 30, mon)).toThrow(/giorno di palestra/);
    expect(() => addGymEasy(initialState(), 3, "ven", 30, mon)).toThrow(/giorno di palestra/);
  });
  it("non nel passato, non su un giorno già fatto", () => {
    expect(() => addGymEasy(initialState(), 3, "lun", 30, "2026-12-15")).toThrow(/già passato/);
    const withGym = saveGymLog(initialState(), { id: "g", date: mon, workoutId: "A", entries: [{ exerciseId: "squat", name: "Squat", sets: [{ weightKg: 60, reps: 5 }] }] });
    expect(() => addGymEasy(withGym, 3, "lun", 30, mon)).toThrow(/già fatto/);
  });
  it("durata tra 15 e 90 minuti; settimana valida", () => {
    expect(() => addGymEasy(initialState(), 3, "lun", 10, mon)).toThrow(/tra 15 e 90/);
    expect(() => addGymEasy(initialState(), 3, "lun", 100, mon)).toThrow(RangeError);
    expect(() => addGymEasy(initialState(), 3, "lun", 30.5, mon)).toThrow(RangeError);
    expect(() => addGymEasy(initialState(), 99, "lun", 30, mon)).toThrow(/Settimana non valida/);
    for (const m of GYM_EASY_MINUTES) expect(() => addGymEasy(initialState(), 3, "lun", m, mon)).not.toThrow();
  });
  it("attachAddons non tocca settimane senza easy", () => {
    expect(attachAddons(W2, [])).toBe(W2);
    expect(attachAddons(W2, [{ weekIndex: 5, weekday: "lun", durationMin: 30 }])).toBe(W2);
  });
});

describe("easy abbinata e spostamenti", () => {
  it("se sposti la palestra, la easy va con lei", () => {
    let s = addGymEasy(initialState(), 3, "mer", 30, mon);
    s = moveDay(s, 3, "mer", "ven", mon);
    const ven = sessionOn(s, "ven");
    expect(ven.kind).toBe("gym");
    expect(ven.easyAddon).toEqual({ durationMin: 30 });
    expect(ven.from).toBe("mer");
    expect(sessionOn(s, "mer").easyAddon).toBeUndefined();
  });
  it("si può abbinare anche dopo lo spostamento, con il giorno del piano base", () => {
    let s = moveDay(initialState(), 3, "mer", "ven", mon);
    s = addGymEasy(s, 3, "mer", 40, mon);
    expect(sessionOn(s, "ven").easyAddon).toEqual({ durationMin: 40 });
  });
});

describe("easy abbinata e regole del coach", () => {
  it("lo stop per dolore puntiforme alla tibia toglie la easy (e dice perché)", () => {
    let s = addGymEasy(initialState(), 3, "mer", 30, mon);
    s = addCheckIn(s, { date: "2026-12-15", pain: 2, painLocation: "tibia", painType: "puntiforme" });
    const e = effectiveWeek(W2, s, "2026-12-15");
    expect(e.week.sessions.find((x) => x.weekday === "mer")?.easyAddon).toBeUndefined();
    expect(e.week.sessions.find((x) => x.weekday === "mer")?.kind).toBe("gym");
    expect(e.adjustments.some((a) => a.rule === "R3" && a.weekday === "mer" && /easy in palestra/.test(a.reason))).toBe(true);
  });
  it("la easy prima dello stop resta (il giorno è precedente alla segnalazione)", () => {
    let s = addGymEasy(initialState(), 3, "lun", 30, mon);
    s = addCheckIn(s, { date: "2026-12-15", pain: 2, painLocation: "tibia", painType: "puntiforme" });
    expect(effectiveWeek(W2, s, "2026-12-15").week.sessions.find((x) => x.weekday === "lun")?.easyAddon).toBeDefined();
  });
  it("avvisi: nessuno se va tutto bene", () => {
    expect(easyAddonWarnings(W2, initialState(), mon, 30)).toEqual([]);
  });
  it("avvisi: dolore a tibie ≥3, gambe pesanti, scarico/mezza, stop", () => {
    const pain = addCheckIn(initialState(), { date: "2026-12-03", pain: 3, painLocation: "tibia", painType: "diffuso" });
    expect(easyAddonWarnings(W2, pain, mon, 30).join(" ")).toMatch(/Dolore/);
    const heavy = addCheckIn(initialState(), { date: "2026-12-04", pain: 0, heavyLegs: true });
    expect(easyAddonWarnings(W2, heavy, mon, 30).join(" ")).toMatch(/Gambe pesanti/);
    expect(easyAddonWarnings(PLAN_WEEKS[9], initialState(), "2027-01-25", 30).join(" ")).toMatch(/scarico/);
    const stop = addCheckIn(initialState(), { date: "2026-12-06", pain: 2, painLocation: "tibia", painType: "puntiforme" });
    expect(easyAddonWarnings(W2, stop, mon, 30).join(" ")).toMatch(/R3/);
  });
  it("avvisi: non dice 'parte dalla settimana 5' (la easy in palestra la scegli tu)", () => {
    expect(easyAddonWarnings(PLAN_WEEKS[3], initialState(), mon, 30).join(" ")).not.toMatch(/settimana 5/);
  });
  it("avvisi: oltre il +10% dei km", () => {
    const s = { ...initialState(), baselineWeeklyKm: 20 };
    expect(easyAddonWarnings(W2, s, mon, 40).join(" ")).toMatch(/\+10%/);
  });
});

describe("salvataggio", () => {
  it("un vecchio salvataggio senza easy abbinate si legge lo stesso", () => {
    const old = { ...initialState() } as Record<string, unknown>;
    delete old.gymEasies;
    expect(parseState(old)?.gymEasies).toEqual([]);
  });
});
