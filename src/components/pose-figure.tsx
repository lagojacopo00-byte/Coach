import type { PoseId } from "../domain/mobility";

type P = [number, number];
interface Pose {
  hip: P;
  /** Angolo del busto in gradi (0 = verso destra, 90 = su). */
  torso: number;
  /** Angolo della testa rispetto al busto. */
  head?: number;
  /** Bersagli di mani e piedi (vicino, lontano). */
  hands: [P, P];
  feet: [P, P];
  /** Lato in cui piega il ginocchio / gomito (+1 / -1). */
  knee?: [1 | -1, 1 | -1];
  elbow?: [1 | -1, 1 | -1];
}

const FLOOR = 100;
const L = { torso: 38, upper: 21, fore: 19, thigh: 29, shin: 28, head: 8 };

const rad = (d: number): number => (d * Math.PI) / 180;
const add = (p: P, a: number, len: number): P => [p[0] + Math.cos(rad(a)) * len, p[1] - Math.sin(rad(a)) * len];

/** Cinematica inversa a due segmenti: la giuntura sta a lato `side` della retta radice→bersaglio. */
function ik(root: P, target: P, l1: number, l2: number, side: 1 | -1): { mid: P; end: P } {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const ang = base + side * a;
  const mid: P = [root[0] + Math.cos(ang) * l1, root[1] + Math.sin(ang) * l1];
  const end: P = [root[0] + Math.cos(base) * d, root[1] + Math.sin(base) * d];
  return { mid, end };
}

const F = FLOOR;
export const POSES: Record<PoseId, Pose> = {
  seduto9090: { hip: [78, F - 5], torso: 82, hands: [[104, F - 3], [96, F - 3]], feet: [[104, F - 3], [52, F - 3]], knee: [-1, 1], elbow: [1, 1] },
  piccione: { hip: [74, F - 14], torso: 55, hands: [[110, F - 2], [104, F - 2]], feet: [[88, F - 4], [28, F - 4]], knee: [-1, 1], elbow: [-1, -1] },
  affondo: { hip: [78, F - 38], torso: 90, hands: [[78, F - 82], [80, F - 82]], feet: [[104, F - 2], [38, F - 2]], knee: [1, 1], elbow: [-1, -1] },
  rana: { hip: [44, F - 28], torso: 25, hands: [[88, F - 2], [96, F - 2]], feet: [[92, F - 2], [60, F - 2]], knee: [1, 1], elbow: [-1, -1] },
  squat: { hip: [62, F - 20], torso: 72, hands: [[84, F - 22], [88, F - 24]], feet: [[78, F - 2], [74, F - 2]], knee: [1, 1], elbow: [-1, -1] },
  quad: { hip: [76, F - 56], torso: 92, hands: [[58, F - 36], [78, F - 42]], feet: [[78, F - 2], [60, F - 52]], knee: [1, 1], elbow: [-1, -1] },
  flessione: { hip: [62, F - 58], torso: -25, head: -30, hands: [[88, F - 14], [92, F - 10]], feet: [[66, F - 2], [60, F - 2]], knee: [1, 1], elbow: [1, 1] },
  polpaccio: { hip: [70, F - 56], torso: 70, hands: [[102, F - 70], [104, F - 74]], feet: [[88, F - 2], [38, F - 2]], knee: [1, 1], elbow: [-1, -1] },
  figura4: { hip: [58, F - 6], torso: 180, head: 0, hands: [[84, F - 40], [92, F - 40]], feet: [[78, F - 40], [88, F - 52]], knee: [-1, -1], elbow: [-1, -1] },
  bimbo: { hip: [38, F - 14], torso: 22, head: -10, hands: [[100, F - 3], [106, F - 3]], feet: [[34, F - 2], [28, F - 2]], knee: [1, 1], elbow: [1, 1] },
  gatto: { hip: [38, F - 36], torso: 14, head: -50, hands: [[88, F - 2], [92, F - 2]], feet: [[30, F - 2], [24, F - 2]], knee: [1, 1], elbow: [1, 1] },
  mucca: { hip: [38, F - 36], torso: -6, head: 55, hands: [[88, F - 2], [92, F - 2]], feet: [[30, F - 2], [24, F - 2]], knee: [1, 1], elbow: [1, 1] },
  ponte: { hip: [66, F - 34], torso: 195, head: 0, hands: [[38, F - 2], [32, F - 2]], feet: [[80, F - 2], [86, F - 2]], knee: [-1, -1], elbow: [-1, -1] },
  rotazione: { hip: [38, F - 36], torso: 10, head: 15, hands: [[84, F - 2], [58, F - 70]], feet: [[30, F - 2], [24, F - 2]], knee: [1, 1], elbow: [1, 1] },
};

/** Omino stilizzato in posa: disegno a linee, mai una foto. Il lato lontano è più tenue. */
export function PoseFigure({ pose, className = "" }: { pose: PoseId; className?: string }) {
  const p = POSES[pose];
  const knee = p.knee ?? [1, 1];
  const elbow = p.elbow ?? [1, 1];
  const shoulder = add(p.hip, p.torso, L.torso);
  const neck = add(shoulder, p.torso, 3);
  const headC = add(neck, p.torso + (p.head ?? 0), L.head + 2);
  const legs = [0, 1].map((i) => ik(p.hip, p.feet[i], L.thigh, L.shin, knee[i]));
  const arms = [0, 1].map((i) => ik(shoulder, p.hands[i], L.upper, L.fore, elbow[i]));
  const line = (pts: P[], far: boolean) => (
    <polyline points={pts.map((q) => q.map((v) => v.toFixed(1)).join(",")).join(" ")} fill="none" strokeWidth={far ? 4 : 5} strokeLinecap="round" strokeLinejoin="round" opacity={far ? 0.45 : 1} />
  );
  return (
    <svg viewBox="0 -4 150 112" role="img" aria-label="Posizione dell'esercizio" className={`text-zinc-800 dark:text-zinc-100 ${className}`} stroke="currentColor">
      <line x1="4" y1={FLOOR + 1} x2="146" y2={FLOOR + 1} strokeWidth="2" className="text-zinc-300 dark:text-zinc-600" stroke="currentColor" />
      {line([p.hip, legs[1].mid, legs[1].end], true)}
      {line([shoulder, arms[1].mid, arms[1].end], true)}
      {line([p.hip, shoulder], false)}
      {line([p.hip, legs[0].mid, legs[0].end], false)}
      {line([shoulder, arms[0].mid, arms[0].end], false)}
      <circle cx={headC[0]} cy={headC[1]} r={L.head} fill="none" strokeWidth="4" className="text-orange-500" stroke="currentColor" />
    </svg>
  );
}
