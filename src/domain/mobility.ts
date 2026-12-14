/** Routine di mobilità: dati puri. Le figure sono disegnate da `PoseFigure` con lo stesso `pose`. */

/** Id della cartella in public/mobility (foto: free-exercise-db, pubblico dominio), con due fotogrammi 0.jpg e 1.jpg. */
export type PoseId = string;

export interface MobilityStep {
  name: string;
  pose: PoseId;
  /** Durata della tenuta, in secondi (per lato se `perSide`). */
  seconds: number;
  perSide?: boolean;
  /** Movimento continuo (ripetizioni lente) invece di una posizione da tenere. */
  dynamic?: boolean;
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
    minutes: 11,
    when: "A fine giornata o dopo la palestra. Per l'anca, soprattutto se stai seduto molto.",
    steps: [
      { name: "Affondo basso", pose: "Kneeling_Hip_Flexor", seconds: 60, perSide: true, how: "Un piede avanti, ginocchio dietro a terra. Busto alto, spingi il bacino avanti e in basso.", tip: "Senti la parte davanti dell'anca dietro. Non inarcare la schiena." },
      { name: "Farfalla", pose: "Groin_and_Back_Stretch", seconds: 90, how: "Seduto, piante dei piedi unite, ginocchia aperte. Inclinati in avanti dal bacino con la schiena lunga.", tip: "Apre l'interno coscia. Se le ginocchia sono alte, siediti su un cuscino." },
      { name: "Figura 4 da sdraiato", pose: "Ankle_On_The_Knee", seconds: 60, perSide: true, how: "Sdraiato, caviglia di una gamba sul ginocchio dell'altra. Tira la coscia di sotto verso il petto con le mani.", tip: "Gluteo e fianco. Testa e spalle a terra." },
      { name: "Ginocchio al lato opposto", pose: "Knee_Across_The_Body", seconds: 60, perSide: true, how: "Sdraiato, porta un ginocchio piegato verso l'altro lato del corpo, aiutandoti con la mano. Spalle a terra.", tip: "Allunga gluteo e bassa schiena. Respira lento." },
      { name: "Ginocchia al petto", pose: "Hug_Knees_To_Chest", seconds: 60, how: "Sdraiato, abbraccia le ginocchia e portale al petto. Se vuoi, dondola piano.", tip: "Rilassa il collo. Serve a scaricare la schiena." },
      { name: "Posizione del bambino", pose: "Childs_Pose", seconds: 90, how: "In ginocchio, siediti sui talloni e allunga le braccia avanti con la fronte a terra.", tip: "Respira nella schiena. Lascia andare tutto." },
    ],
  },
  {
    id: "corsa",
    name: "Dopo la corsa",
    minutes: 9,
    when: "Subito dopo una easy o a fine giornata. Corto e dolce.",
    steps: [
      { name: "Polpacci al muro", pose: "Calf_Stretch_Hands_Against_Wall", seconds: 50, perSide: true, how: "Mani al muro, una gamba dietro con tallone a terra e gamba tesa. Avanza il bacino verso il muro.", tip: "Tallone sempre a terra. Poi ripeti con il ginocchio dietro piegato per il soleo." },
      { name: "Quadricipite", pose: "Quad_Stretch", seconds: 45, perSide: true, how: "Porta il tallone verso il gluteo e tienilo con la mano. Ginocchia vicine, bacino in avanti.", tip: "Senti la parte davanti della coscia. Se il ginocchio dà fastidio, fermati." },
      { name: "Flessione in avanti", pose: "Standing_Toe_Touches", seconds: 45, how: "In piedi, ginocchia appena morbide: scendi lentamente con la schiena rilassata verso i piedi.", tip: "Femorali dietro la coscia. Non rimbalzare." },
      { name: "Figura 4 da sdraiato", pose: "Ankle_On_The_Knee", seconds: 60, perSide: true, how: "Sdraiato, caviglia di una gamba sul ginocchio dell'altra. Tira la coscia di sotto verso il petto.", tip: "Gluteo e fianco. Testa e spalle a terra." },
      { name: "Affondo basso", pose: "Kneeling_Hip_Flexor", seconds: 45, perSide: true, how: "Un piede avanti, ginocchio dietro a terra. Spingi il bacino avanti e in basso.", tip: "Davanti all'anca dietro. Non inarcare la schiena." },
      { name: "Ginocchia al petto", pose: "Hug_Knees_To_Chest", seconds: 45, how: "Sdraiato, abbraccia le ginocchia e portale al petto.", tip: "Collo rilassato." },
      { name: "Posizione del bambino", pose: "Childs_Pose", seconds: 60, how: "In ginocchio, siediti sui talloni, braccia avanti, fronte a terra.", tip: "Respira lento." },
    ],
  },
  {
    id: "mattina",
    name: "Sciogli tutto",
    minutes: 11,
    when: "Al mattino o prima di una seduta (anche di pesi). Più movimento che tenuta.",
    steps: [
      { dynamic: true, name: "Gatto", pose: "Cat_Stretch", seconds: 60, how: "In quadrupedia, spingi le mani a terra e arrotonda la schiena, poi torna neutro. Respira lento.", tip: "Movimento lento, 8 respiri." },
      { dynamic: true, name: "Groiners", pose: "Groiners", seconds: 60, how: "Da posizione a ponte con mani e piedi a terra, porta un piede accanto alla mano e spingi il ginocchio in fuori, poi cambia.", tip: "Più scendi, più apri l'anca. Ritmo calmo." },
      { dynamic: true, name: "World's greatest stretch", pose: "Worlds_Greatest_Stretch", seconds: 60, perSide: true, how: "Affondo con le mani a terra, poi ruota il busto aprendo un braccio verso il soffitto.", tip: "Segui la mano con lo sguardo. Unisce anca, schiena e spalle." },
      { dynamic: true, name: "Ponte glutei", pose: "Pelvic_Tilt_Into_Bridge", seconds: 60, how: "Sdraiato con i piedi vicini ai glutei, alza il bacino stringendo i glutei, poi scendi. 10 ripetizioni.", tip: "Spingi con i glutei, non con la schiena." },
      { dynamic: true, name: "Cerchi con l'anca", pose: "Standing_Hip_Circles", seconds: 40, perSide: true, how: "In piedi, alza un ginocchio e disegna grandi cerchi con l'anca, in un senso e nell'altro.", tip: "Appoggiati a un muro se serve." },
      { name: "Flessione in avanti", pose: "Standing_Toe_Touches", seconds: 45, how: "In piedi, scendi piano verso i piedi con la schiena rilassata.", tip: "Ginocchia morbide, niente rimbalzi." },
      { name: "Affondo basso", pose: "Kneeling_Hip_Flexor", seconds: 60, perSide: true, how: "Un piede avanti, ginocchio dietro a terra. Bacino avanti e in basso.", tip: "Davanti all'anca dietro." },
      { name: "Ginocchio al lato opposto", pose: "Knee_Across_The_Body", seconds: 45, perSide: true, how: "Sdraiato, porta un ginocchio piegato verso l'altro lato del corpo.", tip: "Spalle a terra." },
    ],
  },
];

/** Secondi per spostarti e metterti in posizione prima di ogni esercizio. */
export const TRANSITION_SECONDS = 10;

export interface Segment {
  stepIndex: number;
  /** "Lato destro", "Lato sinistro" o undefined. */
  side?: "destro" | "sinistro";
  /** Secondi dall'inizio della routine in cui parte la tenuta e in cui finisce. */
  from: number;
  to: number;
}

/** Cronoprogramma: per ogni esercizio, 10" per metterti in posizione e poi i secondi di tenuta (due volte se per lato). */
export function schedule(r: MobilityRoutine): Segment[] {
  const out: Segment[] = [];
  let t = 0;
  r.steps.forEach((s, stepIndex) => {
    t += TRANSITION_SECONDS;
    const sides = s.perSide ? (["destro", "sinistro"] as const) : ([undefined] as const);
    for (const side of sides) {
      out.push({ stepIndex, ...(side ? { side } : {}), from: t, to: t + s.seconds });
      t += s.seconds;
    }
  });
  return out;
}

export const totalSeconds = (r: MobilityRoutine): number => schedule(r).at(-1)?.to ?? 0;

export const stepSeconds = (s: MobilityStep): number => s.seconds * (s.perSide ? 2 : 1);
export const routineSeconds = totalSeconds;
