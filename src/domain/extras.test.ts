import { describe, expect, it } from "vitest";
import { DEFAULT_EMOM, addDayExtra, emomTotals, removeDayExtra, saveCustom, saveEmom, suggestEmom, zone2Share, type EmomLog } from "./extras";
import { initialState, parseState } from "./state";
import type { Run } from "./types";

const emom = (o: Partial<EmomLog> = {}): EmomLog => ({ id: "e1", date: "2026-12-14", ...DEFAULT_EMOM, roundsDone: 15, ...o });
const run = (o: Partial<Run>): Run => ({ id: "r", date: "2026-12-14", kind: "easy", km: 5, durationSec: 1800, pain: 0, ...o });

describe("extra del giorno", () => {
  it("aggiunge senza doppioni e rimuove", () => {
    let l = addDayExtra([], { id: "1", date: "2026-12-14", kind: "emom" });
    l = addDayExtra(l, { id: "2", date: "2026-12-14", kind: "emom" });
    expect(l).toHaveLength(1);
    expect(removeDayExtra(l, "2")).toHaveLength(0);
  });
  it("l'allenamento libero vuole un nome", () => {
    expect(() => addDayExtra([], { id: "1", date: "2026-12-14", kind: "custom", label: " " })).toThrow(/nome/);
  });
});

describe("EMOM calisthenics", () => {
  it("parte da 15' con 2 trazioni + 8 flessioni", () => {
    expect(suggestEmom([])).toMatchObject({ minutes: 15, blocks: [{ reps: 2 }, { reps: 8 }] });
  });
  it("totali per esercizio", () => {
    expect(emomTotals(emom({ roundsDone: 12 }))).toEqual([
      { exercise: "Trazioni prone esplosive al petto", reps: 24 },
      { exercise: "Flessioni", reps: 96 },
    ]);
  });
  it("giri incompleti: stesso carico; completi: +2'; a 20': +1 ripetizione e si riparte da 15'", () => {
    expect(suggestEmom([emom({ roundsDone: 13 })])).toMatchObject({ minutes: 15 });
    expect(suggestEmom([emom()])).toMatchObject({ minutes: 17 });
    const s = suggestEmom([emom({ minutes: 19, roundsDone: 19 })]);
    expect(s.minutes).toBe(20);
    const t = suggestEmom([emom({ minutes: 20, roundsDone: 20 })]);
    expect(t.minutes).toBe(15);
    expect(t.blocks[0].reps).toBe(3);
  });
  it("valida i giri", () => {
    expect(() => saveEmom([], emom({ roundsDone: 16 }))).toThrow(/giri/);
    expect(() => saveEmom([], emom({ blocks: [] }))).toThrow(/esercizio/);
    expect(saveEmom([emom()], emom({ roundsDone: 10 }))).toHaveLength(1);
  });
});

describe("allenamento personalizzato", () => {
  it("tiene i dati liberi non vuoti", () => {
    const l = saveCustom([], { id: "c", date: "2026-12-14", name: " Nuotata in piscina ", durationMin: 40, stats: [{ label: "Vasche", value: "40" }, { label: "", value: "x" }] });
    expect(l[0].name).toBe("Nuotata in piscina");
    expect(l[0].stats).toEqual([{ label: "Vasche", value: "40" }]);
  });
  it("vuole un nome", () => {
    expect(() => saveCustom([], { id: "c", date: "2026-12-14", name: "", stats: [] })).toThrow();
  });
});

describe("% tempo in Z2", () => {
  it("media pesata sul tempo dei dati inseriti", () => {
    const s = zone2Share([run({ durationSec: 3000, z2Pct: 80 }), run({ durationSec: 1000, z2Pct: 40 })]);
    expect(s).toEqual({ pct: 70, measured: 2, estimated: 0 });
  });
  it("senza dato stima dalla FC media (LTHR 170 → Z2 138–151)", () => {
    const s = zone2Share([run({ durationSec: 1800, avgHr: 145 }), run({ durationSec: 1800, avgHr: 160 })], 170);
    expect(s).toEqual({ pct: 50, measured: 0, estimated: 2 });
  });
  it("senza dati né LTHR non c'è", () => {
    expect(zone2Share([run({ avgHr: 145 })])).toBeUndefined();
    expect(zone2Share([])).toBeUndefined();
  });
});

describe("stato", () => {
  it("un salvataggio vecchio senza i nuovi campi si legge con i valori di partenza", () => {
    const { dayExtras: _a, emomLogs: _b, customActivities: _c, ...old } = initialState();
    void _a; void _b; void _c;
    const s = parseState(old);
    expect(s?.dayExtras).toEqual([]);
    expect(s?.emomLogs).toEqual([]);
    expect(s?.customActivities).toEqual([]);
  });
});
