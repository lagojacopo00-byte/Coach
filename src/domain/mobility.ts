/** Routine di mobilità: dati puri. Le figure sono disegnate da `PoseFigure` con lo stesso `pose`. */

export type PoseId =
  | "seduto9090"
  | "piccione"
  | "affondo"
  | "rana"
  | "squat"
  | "quad"
  | "flessione"
  | "polpaccio"
  | "figura4"
  | "bimbo"
  | "gatto"
  | "mucca"
  | "ponte"
  | "rotazione";

export interface MobilityStep {
  name: string;
  pose: PoseId;
  /** Durata della tenuta, in secondi (per lato se `perSide`). */
  seconds: number;
  perSide?: boolean;
  /** Come si fa, in poche parole. */
  how: string;
  /** Cosa devi sentire / errore da evitare. */
  tip: string;
}

export interface MobilityRoutine {
  id: string;
  name: string;
  minutes: number;
  when: string;
  steps: MobilityStep[];
}

export const MOBILITY_ROUTINES: MobilityRoutine[] = [
  {
    id: "anche",
    name: "Anche aperte",
    minutes: 15,
    when: "A fine giornata o dopo la palestra. Per l'anca e per chi sta seduto tanto.",
    steps: [
      { name: "Seduto 90/90", pose: "seduto9090", seconds: 45, perSide: true, how: "Seduto a terra, davanti gamba piegata a 90°, dietro l'altra a 90° di lato. Tronco dritto, poi inclinati in avanti sulla gamba davanti.", tip: "Senti il gluteo davanti e l'anca dietro. Se ti stacchi da terra, siediti su un cuscino." },
      { name: "Piccione", pose: "piccione", seconds: 45, perSide: true, how: "Da quadrupedia porta un ginocchio in avanti dietro la mano, la gamba dietro si allunga a terra. Abbassa il busto sugli avambracci.", tip: "Gluteo e fianco si sciolgono. Se il ginocchio protesta, metti un cuscino sotto il gluteo." },
      { name: "Affondo basso", pose: "affondo", seconds: 40, perSide: true, how: "Un piede avanti, ginocchio dietro a terra. Spingi il bacino in avanti e in basso, busto alto, braccia su.", tip: "Senti la parte davanti dell'anca dietro. Non inarcare la schiena." },
      { name: "Rana", pose: "rana", seconds: 60, how: "In quadrupedia allarga le ginocchia più che puoi, piedi indietro e girati all'esterno. Spingi il bacino indietro.", tip: "Apre l'interno coscia. Vai piano: è intensa, respira lungo." },
      { name: "Squat profondo", pose: "squat", seconds: 60, how: "Accovacciati più in basso che puoi, talloni a terra, gomiti dentro le ginocchia per spingerle fuori.", tip: "Se i talloni si alzano, appoggia sotto un asciugamano arrotolato." },
    ],
  },
  {
    id: "corsa",
    name: "Dopo la corsa",
    minutes: 10,
    when: "Subito dopo una easy o a fine giornata. Corto, dolce.",
    steps: [
      { name: "Polpacci al muro", pose: "polpaccio", seconds: 40, perSide: true, how: "Mani al muro, una gamba dietro con il tallone a terra e la gamba tesa. Avanza il bacino verso il muro.", tip: "Tallone sempre a terra. Poi ripeti con il ginocchio dietro piegato per il soleo." },
      { name: "Quadricipite in piedi", pose: "quad", seconds: 35, perSide: true, how: "In piedi, porta il tallone al gluteo e tienilo con la mano. Ginocchia vicine, bacino in avanti.", tip: "Non inarcare la schiena. Appoggiati a un muro se perdi l'equilibrio." },
      { name: "Flessione in avanti", pose: "flessione", seconds: 40, how: "In piedi con le ginocchia appena morbide, lasciati cadere in avanti con la schiena rilassata e le braccia a penzoloni.", tip: "Femorali dietro la coscia. Non rimbalzare." },
      { name: "Figura 4 da sdraiato", pose: "figura4", seconds: 45, perSide: true, how: "Sdraiato, caviglia di una gamba sul ginocchio dell'altra. Tira la coscia di sotto verso il petto.", tip: "Gluteo e piriforme. Spalle e testa a terra." },
      { name: "Posizione del bambino", pose: "bimbo", seconds: 60, how: "In ginocchio, siediti sui talloni e allunga le braccia avanti, fronte a terra.", tip: "Respira nella schiena. Lascia andare tutto." },
    ],
  },
  {
    id: "mattina",
    name: "Sciogli tutto",
    minutes: 12,
    when: "Al mattino o prima di una seduta (anche di pesi). Più movimento che tenuta.",
    steps: [
      { name: "Gatto", pose: "gatto", seconds: 30, how: "In quadrupedia, spingi forte le mani a terra e arrotonda la schiena, mento al petto. Respira lento.", tip: "Alterna con la mucca: 8 respiri in tutto." },
      { name: "Mucca", pose: "mucca", seconds: 30, how: "Dalla quadrupedia, abbassa la pancia, alza petto e sguardo.", tip: "Movimento lento, controllato, senza forzare le lombari." },
      { name: "Rotazione del busto", pose: "rotazione", seconds: 30, perSide: true, how: "Quadrupedia, una mano dietro la testa: porta il gomito verso il basso e poi apri verso il soffitto seguendolo con lo sguardo.", tip: "Ruota dal torace, non dalla zona lombare." },
      { name: "Ponte glutei", pose: "ponte", seconds: 40, how: "Sdraiato, piedi vicini ai glutei. Spingi i talloni e alza il bacino, stringi i glutei in alto per 2 secondi e scendi.", tip: "10 ripetizioni. Costole giù, spingi con i glutei e non con la schiena." },
      { name: "Affondo con apertura", pose: "affondo", seconds: 40, perSide: true, how: "Affondo basso, poi muovi dentro e fuori il bacino con piccole spinte, restando morbido.", tip: "Cerca di stare più basso a ogni respiro." },
      { name: "Squat profondo", pose: "squat", seconds: 45, how: "Accovacciato, oscilla piano da un lato all'altro spostando il peso, poi resta fermo ad aprire le anche.", tip: "Talloni a terra, petto alto." },
    ],
  },
];

export const stepSeconds = (s: MobilityStep): number => s.seconds * (s.perSide ? 2 : 1);
export const routineSeconds = (r: MobilityRoutine): number => r.steps.reduce((t, s) => t + stepSeconds(s), 0);
