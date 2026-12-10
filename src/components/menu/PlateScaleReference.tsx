import { useId } from "react";

export const REFERENCE_PLATE_CM = 26;

type Props = { imageUrl: string; diameterCm: number; name: string; className?: string };

/** Mesa neutra dibujada en centímetros: la foto cenital y el plato estándar comparten escala exacta. */
export function PlateScaleReference({ imageUrl, diameterCm, name, className }: Props) {
  const uid = useId().replace(/[^\w-]/g, "");
  const M = 3;
  const R = REFERENCE_PLATE_CM;
  const D = diameterCm;
  const tall = Math.max(R, D);
  const cy = M + tall / 2;
  const refCx = M + 4 + R / 2;
  const dishX = refCx + R / 2 + 8;
  const width = dishX + D + M;
  const rulerY = M + tall + 4.5;
  const rulerLen = Math.min(30, Math.floor(width - 2 * M));
  const height = rulerY + 5;
  const forkX = M + 1.5;
  const knifeX = refCx + R / 2 + 2;
  const cutleryTop = cy - 9.5;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${name} a escala real, ${D} cm, junto a un plato estándar de ${R} cm`}
      className={className}
      data-testid="plate-scale"
    >
      <defs>
        <clipPath id={`clip-${uid}`}>
          <circle cx={dishX + D / 2} cy={cy} r={D / 2} />
        </clipPath>
        <filter id={`shadow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0.35" stdDeviation="0.45" floodColor="#171614" floodOpacity="0.28" />
        </filter>
      </defs>
      <rect width={width} height={height} fill="#EFEBE3" />

      <g fill="none" stroke="#645E56" strokeWidth={0.08} strokeLinecap="round">
        <path
          d={`M${forkX - 0.7} ${cutleryTop} v3.6 q0 1.4 0.7 1.4 q0.7 0 0.7 -1.4 v-3.6 M${forkX - 0.23} ${cutleryTop} v3.6 M${forkX + 0.23} ${cutleryTop} v3.6 M${forkX} ${cutleryTop + 5} v14`}
        />
        <path d={`M${knifeX} ${cutleryTop} c1.1 0.4 1.2 3.5 1.1 8.5 h-1.1 z M${knifeX + 0.4} ${cutleryTop + 8.5} v10.5`} />
        <circle cx={refCx} cy={cy} r={R / 2} fill="#F6F4EF" />
        <circle cx={refCx} cy={cy} r={R / 2 - 2.6} strokeDasharray="0.3 0.3" />
      </g>

      <g filter={`url(#shadow-${uid})`}>
        <image
          href={imageUrl}
          x={dishX}
          y={cy - D / 2}
          width={D}
          height={D}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#clip-${uid})`}
        />
      </g>

      <g fontFamily="var(--font-jetbrains-mono), monospace" fontSize={1.1} fill="#645E56" textAnchor="middle">
        <text x={refCx} y={M + tall + 2}>Plato estándar · {R} cm</text>
        <text x={dishX + D / 2} y={M + tall + 2} fill="#171614">
          Ø {D} cm
        </text>
      </g>

      <g stroke="#645E56" strokeWidth={0.06}>
        <line x1={M} y1={rulerY} x2={M + rulerLen} y2={rulerY} />
        {Array.from({ length: rulerLen + 1 }, (_, i) => (
          <line key={i} x1={M + i} y1={rulerY} x2={M + i} y2={rulerY + (i % 5 === 0 ? 1 : 0.5)} />
        ))}
      </g>
      <g fontFamily="var(--font-jetbrains-mono), monospace" fontSize={0.8} fill="#645E56" textAnchor="middle">
        {Array.from({ length: Math.floor(rulerLen / 5) + 1 }, (_, i) => (
          <text key={i} x={M + i * 5} y={rulerY + 2.1}>
            {i * 5}
          </text>
        ))}
        <text x={M + rulerLen + 1.2} y={rulerY + 2.1} textAnchor="start">
          cm
        </text>
      </g>
    </svg>
  );
}
