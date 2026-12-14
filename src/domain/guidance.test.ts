import { describe, expect, it } from "vitest";
import { KIND_LABEL, paceHint, shortDate } from "./guidance";
import { defaultProfile } from "./profile";
import { recalcFromThresholdTest, applyRecalculation } from "./rules";
import { SESSION_KINDS, type Session } from "./types";

const s = (kind: Session["kind"]): Session => ({ weekday: "mar", kind, description: "" });

describe("guidance", () => {
  it("prima del test l'easy è a sensazione, senza numeri inventati", () => {
    expect(paceHint(s("easy"), defaultProfile())).toMatch(/talk test/);
  });
  it("dopo il test i ritmi e la FC Z2 vengono dal profilo", () => {
    const p = applyRecalculation(defaultProfile(), recalcFromThresholdTest({ last20AvgHr: 170, last20PaceSecPerKm: 330 }));
    const h = paceHint(s("easy"), p)!;
    expect(h).toContain("6:30–7:00/km");
    expect(h).toContain("139–151 bpm");
    expect(paceHint(s("threshold"), p)).toContain("FC Z4");
  });
  it("RM al ritmo del piano 5:40", () => {
    expect(paceHint(s("long_rm"), defaultProfile())).toContain("5:40/km");
  });
  it("ogni tipo di seduta ha un'etichetta", () => {
    for (const k of SESSION_KINDS) expect(KIND_LABEL[k]).toBeTruthy();
  });
  it("shortDate", () => {
    expect(shortDate("2026-11-23")).toBe("23 nov");
    expect(shortDate("2027-03-14")).toBe("14 mar");
  });
});

import { formatDuration, parseDuration } from "./guidance";
describe("durate", () => {
  it("parseDuration", () => {
    expect(parseDuration("48:30")).toBe(2910);
    expect(parseDuration("1:54:00")).toBe(6840);
    expect(parseDuration("1:60:00")).toBeUndefined();
    expect(parseDuration("45")).toBeUndefined();
    expect(parseDuration("a:bc")).toBeUndefined();
    expect(parseDuration("0:00")).toBeUndefined();
  });
  it("formatDuration", () => {
    expect(formatDuration(2910)).toBe("48:30");
    expect(formatDuration(6840)).toBe("1:54:00");
  });
});

import { sessionBrief, KIND_SHORT, WEEKDAY_SHORT } from "./guidance";
import { PLAN_WEEKS } from "./plan.seed";

describe("sessionBrief: cosa devo fare, al volo", () => {
  const on = (w: number, wd: string) => sessionBrief(PLAN_WEEKS[w].sessions.find((x) => x.weekday === wd)!);
  it("easy a tempo e con allunghi", () => {
    expect(on(0, "gio")).toEqual({ main: "30'", sub: undefined });
    expect(on(3, "gio")).toEqual({ main: "45'", sub: "+6 allunghi" });
    expect(on(4, "mar")).toEqual({ main: "40'", sub: "+4 allunghi" });
  });
  it("soglia: ripetute a distanza (1000, 1500, 2000 m) e a tempo", () => {
    const m = (w: number) => on(w, "mar").main;
    expect([m(3), m(5), m(7), m(11), m(13)]).toEqual(["4×1000", "4×1500", "5×1500", "4×1000", "4×1000"]);
    expect(m(9)).toBe("20'/5 km"); // test di controllo nello scarico
    expect(m(2)).toBe("40'"); // il giorno dopo il test: easy
    expect(m(6)).toBe("3×8'");
    expect(m(8)).toBe("3×10'");
    expect(m(10)).toBe("2×15'");
  });
  it("lunghi, con i km a RM", () => {
    expect(on(1, "dom")).toEqual({ main: "14 km" });
    expect(on(6, "dom")).toEqual({ main: "20 km", sub: "4 a RM" });
    expect(on(12, "dom")).toEqual({ main: "32 km", sub: "12 a RM" });
  });
  it("trail, mezza, maratona, test", () => {
    expect(on(0, "dom").main).toBe("25 km");
    expect(on(13, "dom").main).toBe("21,1 km"); // Roma-Ostia 28/2
    expect(on(11, "dom").main).toBe("24 km");
    expect(on(15, "dom").main).toBe("42,2 km");
    expect(on(2, "lun")).toEqual({ main: "5 km" }); // test 5 km del 7/12
  });
  it("blocchi a RM nei tre formati del piano", () => {
    expect(on(12, "gio")).toEqual({ main: "10 km", sub: "6 a RM" });
    expect(on(13, "gio")).toEqual({ main: "40'", sub: "+4 allunghi" });
    expect(on(14, "mar")).toEqual({ main: "3×3 km", sub: "a RM" });
  });
  it("palestra e riposo non hanno dati", () => {
    expect(on(3, "lun").main).toBe("");
    expect(on(2, "ven").main).toBe("");
  });
  it("ogni seduta di ogni settimana ha un'etichetta breve e i corse hanno un dato", () => {
    for (const w of PLAN_WEEKS)
      for (const s of w.sessions) {
        expect(KIND_SHORT[s.kind]).toBeTruthy();
        if (!["gym", "rest"].includes(s.kind)) expect(sessionBrief(s).main, `${w.index} ${s.weekday}`).not.toBe("");
      }
    expect(WEEKDAY_SHORT.lun).toBe("Lun");
  });
});

import { detailText } from "./guidance";
describe("detailText", () => {
  it("toglie la ripetizione nelle salite, lascia il resto", () => {
    const hills = { weekday: "mar" as const, kind: "hills" as const, description: "Salite 6×30\". 15' easy di riscaldamento, 10' di defaticamento" };
    expect(detailText(hills)).toBe("15' easy di riscaldamento, 10' di defaticamento");
    const thr = PLAN_WEEKS[6].sessions.find((x) => x.kind === "threshold")!;
    expect(detailText(thr)).toBe(thr.description);
    const easy = PLAN_WEEKS[0].sessions.find((x) => x.kind === "easy")!;
    expect(detailText(easy)).toBe(easy.description);
  });
});

import { formatRunSummary, formatTimeDigits, parseOptionalDuration } from "./guidance";
describe("digitazione senza i due punti", () => {
  it("le cifre entrano da destra, come su una calcolatrice", () => {
    expect(formatTimeDigits("4")).toBe("0:04");
    expect(formatTimeDigits("45")).toBe("0:45");
    expect(formatTimeDigits("450")).toBe("4:50");
    expect(formatTimeDigits("4139")).toBe("41:39");
    expect(formatTimeDigits("14105")).toBe("1:41:05");
    expect(formatTimeDigits("015400")).toBe("1:54:00");
    expect(formatTimeDigits("")).toBe("");
  });
  it("ignora ciò che non è una cifra e accetta anche l'incolla", () => {
    expect(formatTimeDigits("1:54:00")).toBe("1:54:00");
    expect(formatTimeDigits("41:39")).toBe("41:39");
    expect(formatTimeDigits("abc")).toBe("");
  });
  it("si cancella un numero alla volta (backspace sul testo formattato)", () => {
    expect(formatTimeDigits("41:3")).toBe("4:13");
    expect(formatTimeDigits("4:1")).toBe("0:41");
  });
  it("rispetta il massimo di cifre (passo: 4)", () => {
    expect(formatTimeDigits("1005", 4)).toBe("10:05");
    expect(formatTimeDigits("10056", 4)).toBe("10:05");
    expect(formatTimeDigits("525", 4)).toBe("5:25");
  });
  it("il risultato si legge sempre con parseDuration (se i secondi sono validi)", () => {
    expect(parseDuration(formatTimeDigits("4139"))).toBe(41 * 60 + 39);
    expect(parseDuration(formatTimeDigits("15230"))).toBe(3600 + 52 * 60 + 30);
    expect(parseDuration(formatTimeDigits("075"))).toBeUndefined(); // 0:75 non esiste
  });
});

describe("durata facoltativa", () => {
  it("vuoto o zero = nessun dato, valida = secondi, secondi sballati = non valida", () => {
    expect(parseOptionalDuration("")).toBe(0);
    expect(parseOptionalDuration("  ")).toBe(0);
    expect(parseOptionalDuration("0:00")).toBe(0);
    expect(parseOptionalDuration("41:39")).toBe(2499);
    expect(parseOptionalDuration("0:75")).toBeUndefined();
  });
});

describe("riepilogo di una corsa", () => {
  it("mostra solo i dati che ci sono", () => {
    expect(formatRunSummary({ km: 5.91, durationSec: 2499 })).toBe("5,9 km · 41:39 · 7:03/km");
    expect(formatRunSummary({ km: 6, durationSec: 0 })).toBe("6,0 km");
    expect(formatRunSummary({ km: 0, durationSec: 1800 })).toBe("30:00");
    expect(formatRunSummary({ km: 0, durationSec: 0 })).toBe("senza km e tempo");
  });
});

describe("piano: martedì a soglia al posto delle salite brevi", () => {
  const tue = (w: number) => PLAN_WEEKS[w].sessions.find((x) => x.weekday === "mar")!;
  it("nel piano non ci sono più salite", () => {
    for (const w of PLAN_WEEKS) expect(w.sessions.some((s) => s.kind === "hills"), `sett. ${w.index}`).toBe(false);
  });
  it("le settimane con ripetute hanno una durata stimata (serve alla stima dei km)", () => {
    for (const w of [3, 5, 7, 11, 13]) {
      expect(tue(w).kind).toBe("threshold");
      expect(tue(w).durationMin, `sett. ${w}`).toBeGreaterThan(45);
    }
  });
  it("la progressione sale e lo scarico torna indietro", () => {
    const reps = (w: number) => /(\d+)×(\d+)/.exec(tue(w).description)!.slice(1).map(Number);
    expect(reps(3)).toEqual([4, 1000]);
    expect(reps(5)).toEqual([4, 1500]);
    expect(reps(7)).toEqual([5, 1500]);
    expect(tue(9)).toMatchObject({ kind: "threshold_test" });
    expect(tue(9).description).toMatch(/controllo/);
    expect(tue(13).description).toMatch(/domenica c'è la Roma-Ostia/);
    expect(reps(13)).toEqual([4, 1000]);
  });
  it("qualità dura solo nella settimana 10 (2×15')", () => {
    expect(PLAN_WEEKS.filter((w) => tue(w.index).hard).map((w) => w.index)).toEqual([10]);
  });
  it("il test del 7/12 è un 5 km", () => {
    const t = PLAN_WEEKS[2].sessions.find((x) => x.kind === "threshold_test")!;
    expect(t.weekday).toBe("lun");
    expect(tue(2).kind).toBe("easy");
    expect(PLAN_WEEKS[1].sessions.some((x) => x.kind === "threshold_test")).toBe(false);
    expect(t.km).toBe(5);
    expect(t.description).toMatch(/Test 5 km/);
  });
});

describe("recuperi tra le ripetute", () => {
  const tue = (w: number) => PLAN_WEEKS[w].sessions.find((x) => x.weekday === "mar")!;
  it("ogni soglia dice quanto dura il recupero e che si trotta (non fermo, non camminando)", () => {
    for (const w of [3, 5, 6, 7, 8, 10, 11, 13]) {
      expect(tue(w).description, `sett. ${w}`).toMatch(/recupero \d+'(\d+")? trotando pianissimo.*senza fermarti e senza camminare/);
    }
    expect(PLAN_WEEKS[14].sessions.find((x) => x.weekday === "mar")!.description).toMatch(/recupero 3' trotando/);
  });
  it("il riepilogo breve mostra il recupero", () => {
    expect(sessionBrief(tue(3))).toEqual({ main: "4×1000", sub: "rec. 2' trotto" });
    expect(sessionBrief(tue(5)).sub).toBe(`rec. 2'30" trotto`);
    expect(sessionBrief(tue(13)).sub).toBe("rec. 2' trotto");
  });
});
