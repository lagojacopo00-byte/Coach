import { ringFraction } from "../domain/rings";

export interface RingSpec {
  label: string;
  done: number;
  planned: number;
  /** Colori del gradiente (da, a). */
  from: string;
  to: string;
  /** Testo del valore, es. "20 / 40 km". */
  text: string;
}

const SIZE = 132;
const STROKE = 13;
const GAP = 4;

/** Anelli concentrici come quelli dell'Apple Watch: il più esterno è il primo. */
export function Rings({ rings, className = "" }: { rings: RingSpec[]; className?: string }) {
  const c = SIZE / 2;
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={rings.map((r) => `${r.label} ${r.text}`).join(", ")} className={className}>
      <defs>
        {rings.map((r, i) => (
          <linearGradient key={i} id={`ring-g-${i}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={r.from} />
            <stop offset="1" stopColor={r.to} />
          </linearGradient>
        ))}
      </defs>
      {rings.map((r, i) => {
        const radius = c - STROKE / 2 - i * (STROKE + GAP);
        const len = 2 * Math.PI * radius;
        const f = ringFraction(r.done, r.planned);
        return (
          <g key={i} transform={`rotate(-90 ${c} ${c})`}>
            <circle cx={c} cy={c} r={radius} fill="none" stroke={r.from} strokeOpacity={0.2} strokeWidth={STROKE} />
            {f > 0 ? (
              <circle
                cx={c}
                cy={c}
                r={radius}
                fill="none"
                stroke={`url(#ring-g-${i})`}
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeDasharray={`${len * f} ${len}`}
                style={{ transition: "stroke-dasharray 0.6s ease" }}
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

/** Legenda accanto agli anelli. */
export function RingsLegend({ rings }: { rings: RingSpec[] }) {
  return (
    <ul className="space-y-2">
      {rings.map((r) => (
        <li key={r.label} className="flex items-center gap-2">
          <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: `linear-gradient(135deg, ${r.from}, ${r.to})` }} aria-hidden />
          <span className="text-sm">
            <span className="block font-semibold leading-tight">{r.text}</span>
            <span className="block text-xs text-zinc-500">{r.label}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
