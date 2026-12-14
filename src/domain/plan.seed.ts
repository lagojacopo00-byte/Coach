import type { IsoDate, Phase, Session, Week, PhaseId } from "./types";

/**
 * Piano base (HANDOFF §4). IMMUTABILE: le modifiche del coach sono override
 * con motivo, mai riscritture di questo file.
 */

export const RACE_DATE: IsoDate = "2027-03-14";

export const PHASES: readonly Phase[] = [
  { id: 0, name: "Avvicinamento", focus: "Scarico + trail easy", start: "2026-11-23", end: "2026-11-29" },
  { id: 1, name: "Base", focus: "Z2, tibie/polpacci, ripetute da 1000 m", start: "2026-11-30", end: "2026-12-27" },
  { id: 2, name: "Sviluppo", focus: "Soglia (ripetute da 1000–1500 m) + RM nel lungo", start: "2026-12-28", end: "2027-02-07" },
  { id: 3, name: "Specifica", focus: "Blocchi a RM, ripetute lunghe da 2000 m", start: "2027-02-08", end: "2027-02-28" },
  { id: 4, name: "Scarico", focus: "Volume giù, intensità mantenuta", start: "2027-03-01", end: "2027-03-14" },
];

const FIRST_MONDAY = Date.UTC(2026, 10, 23);
const DAY_MS = 86_400_000;

const isoAddDays = (days: number): IsoDate =>
  new Date(FIRST_MONDAY + days * DAY_MS).toISOString().slice(0, 10);

const phaseOf = (index: number): PhaseId => {
  if (index === 0) return 0;
  if (index <= 4) return 1;
  if (index <= 10) return 2;
  if (index <= 13) return 3;
  return 4;
};

const DELOAD_WEEKS = [4, 9];

const GYM_LUN: Session = {
  weekday: "lun",
  kind: "gym",
  workoutId: "A",
  description: "Palestra full body A: squat, chin-up zavorrati, panca. Prevenzione: calf raise, tibialis raise",
};
const GYM_MER: Session = {
  weekday: "mer",
  kind: "gym",
  workoutId: "B",
  description: "Palestra full body B: military, stacco a gambe tese, bulgari, tirata. Prevenzione: calf raise (soleo), tibialis raise",
};
const REST_MER: Session = { weekday: "mer", kind: "rest", description: "Riposo o bici Z2" };
const REST_VEN: Session = { weekday: "ven", kind: "rest", description: "Riposo" };
const REST_SAB: Session = { weekday: "sab", kind: "rest", description: "Riposo" };

type Spec = Omit<Session, "weekday">;

/**
 * Costruisce la settimana. Fino alla 4: palestra lun/mer (gambe spezzate), riposo ven/sab, corse mar/gio/dom.
 * Dalla 5 (`four`): 4 corse, lun easy, mar soglia, mer palestra A, gio easy, ven palestra B, sab riposo, dom lungo.
 */
function week(index: number, mar: Spec, gio: Spec, dom: Spec, opts: { gym?: boolean; mon?: Spec; four?: Spec } = {}): Week {
  const gym = opts.gym ?? true;
  const four = opts.four ?? (index >= 5 && index <= 14 ? easy(index === 9 || index === 14 ? 30 : 35) : undefined);
  const sessions: Session[] = four
    ? [
        { weekday: "lun", ...four },
        { weekday: "mar", ...mar },
        { ...GYM_LUN, weekday: "mer" },
        { weekday: "gio", ...gio },
        { ...GYM_MER, weekday: "ven" },
        REST_SAB,
        { weekday: "dom", ...dom },
      ]
    : [
        // `mon` sostituisce la palestra del lunedì (es. il test 5 km).
        ...(opts.mon ? [{ weekday: "lun" as const, ...opts.mon }] : gym ? [GYM_LUN] : []),
        { weekday: "mar", ...mar },
        gym ? GYM_MER : REST_MER,
        { weekday: "gio", ...gio },
        REST_VEN,
        REST_SAB,
        { weekday: "dom", ...dom },
      ];
  return {
    index,
    start: isoAddDays(index * 7),
    end: isoAddDays(index * 7 + 6),
    phase: phaseOf(index),
    deload: DELOAD_WEEKS.includes(index),
    sessions,
  };
}

/** Come si fa il recupero tra le ripetute: trotto lento, non da fermo né camminando. */
const REC = "trotando pianissimo (circa 7:30/km, senza fermarti e senza camminare)";
const WARM = "15' easy di riscaldamento, 10' di defaticamento";

const easy = (min: number, description?: string): Spec => ({
  kind: "easy",
  description: description ?? `${min}' easy`,
  durationMin: min,
});
const threshold = (description: string, extra: Partial<Spec> = {}): Spec => ({ kind: "threshold", description, ...extra });
/** Ripetute a distanza a ritmo soglia/10 km. `durationMin` comprende riscaldamento, recuperi e defaticamento (serve alla stima dei km). */
const intervals = (reps: string, rec: string, durationMin: number, note = ""): Spec =>
  threshold(`Soglia ${reps}, recupero ${rec} ${REC}. ${note}${WARM}`, { durationMin });
const longEasy = (km: number): Spec => ({ kind: "long", description: `${km} km easy`, km });


export const PLAN_WEEKS: readonly Week[] = [
  week(0, easy(45), easy(30), {
    kind: "trail",
    description: "Trail 25 km easy, salite camminate, prova gel ogni 40–45'",
    km: 25,
  }),
  week(1, easy(40, "40' easy (recupero trail)"), easy(40), longEasy(14)),
  // Il test 5 km è lunedì 7/12 (al posto di Full body A): martedì niente qualità, la prima soglia è la settimana dopo.
  week(2, easy(40, "40' easy (il giorno dopo il test: niente qualità)"), easy(45), longEasy(16), {
    mon: {
      kind: "threshold_test",
      description:
        "Test 5 km: in piano. 15' di riscaldamento, poi 5 km il più veloce che riesci a tenere (parti controllato), 10' di defaticamento. Il giorno prima c'è il lungo: il risultato potrebbe uscire un po' prudente",
      km: 5,
    },
  }),
  week(3, intervals("4×1000", "2'", 51, "Prima soglia. "), easy(45, "45' easy + 6 allunghi"), longEasy(18)),
  week(4, easy(40, "Scarico: 40' easy + 4 allunghi"), easy(35), longEasy(14)),
  week(5, intervals("4×1500", "2'30\"", 63), easy(50), longEasy(18)),
  week(6, threshold(`Soglia 3×8', recupero 2' ${REC}. ${WARM}`), easy(50), {
    kind: "long_rm",
    description: "20 km, ultimi 4 a RM (5:40/km)",
    km: 20,
    rmKm: 4,
  }),
  week(7, intervals("5×1500", "2'30\"", 73), easy(50), longEasy(22)),
  week(8, threshold(`Soglia 3×10', recupero 2' ${REC}. ${WARM}`), easy(55), {
    kind: "long_rm",
    description: "24 km con 8 a RM (5:40/km)",
    km: 24,
    rmKm: 8,
  }),
  week(9, { kind: "threshold_test", description: "Test di controllo (settimana di scarico, gambe fresche): 20' a tutta oppure 5 km, in piano. 15' di riscaldamento, parti controllato e spingi davvero, 10' di defaticamento. Conferma zone e ritmi dopo il test del 9/12: si rifà tra un mesetto, non prima", durationMin: 50 }, easy(40), longEasy(16)),
  week(10, threshold(`Soglia 2×15', recupero 3' ${REC}. ${WARM}`, { hard: true }), easy(55), longEasy(26)),
  // La Roma-Ostia (dom 28/2) fa da mezza di prova: il 32 km passa al 21/2 e la settimana della gara è leggera.
  week(11, intervals("4×1000", "2'", 51), easy(45), longEasy(24)),
  week(12, easy(50), {
    kind: "rm_blocks",
    description: "10 km con 6 a RM (5:40/km)",
    km: 10,
    rmKm: 6,
  }, {
    kind: "long_rm",
    description: "32 km, ultimi 12 a RM (5:40/km)",
    km: 32,
    rmKm: 12,
  }),
  week(13, intervals("4×1000", "2'", 51, "Senza forzare: domenica c'è la Roma-Ostia. "), easy(40, "40' easy + 4 allunghi"), {
    kind: "half_test",
    description: "Roma-Ostia, ore 9:00: obiettivo ≤1:54 (5:24/km), non a tutta. Riscaldamento leggero, parti controllato",
    km: 21.1,
  }),
  week(14, {
    kind: "rm_blocks",
    description: `3×3 km a RM, recupero 3' ${REC}. ${WARM}`,
    rmKm: 9,
  }, easy(45), {
    kind: "long_rm",
    description: "20 km con 10 a RM (5:40/km)",
    km: 20,
    rmKm: 10,
  }),
  // Settimana della gara: niente palestra.
  week(
    15,
    { kind: "rm_blocks", description: "40' con 3 km a RM (5:40/km)", durationMin: 40, rmKm: 3 },
    easy(25, "25' easy + 4 allunghi"),
    {
      kind: "race",
      description: "Run Rome The Marathon, ore 8:30. Obiettivo sub 4h (5:41/km)",
      km: 42.195,
    },
    { gym: false },
  ),
];
