'use client';

import { useId, useRef, useState, type PointerEvent } from 'react';
import { useCountUp, useMounted } from './motion';

type Pt = [number, number];

/* ────────────────────────────────────────────────────────────────────────────
   HELPERS
──────────────────────────────────────────────────────────────────────────── */

/** Convierte un color hex (#rgb o #rrggbb) en rgba() con la opacidad indicada. */
export function tint(color: string, alpha: number): string {
  let hex = color.replace('#', '');
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
  if (hex.length !== 6) return color;
  const n = parseInt(hex, 16);
  if (Number.isNaN(n)) return color;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Curva suave sin sobreimpulso (tangentes horizontales entre puntos). */
function smoothPath(pts: Pt[]): string {
  return pts
    .map(([x, y], i) => {
      if (i === 0) return `M${x.toFixed(2)} ${y.toFixed(2)}`;
      const [px, py] = pts[i - 1];
      const mx = (px + x) / 2;
      return `C${mx.toFixed(2)} ${py.toFixed(2)} ${mx.toFixed(2)} ${y.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
}

/* ────────────────────────────────────────────────────────────────────────────
   SPARKLINE
──────────────────────────────────────────────────────────────────────────── */

export function Sparkline({
  values,
  color,
  width = 120,
  height = 30,
  className,
}: {
  values: number[];
  color: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  const gid = `spark-${useId().replace(/:/g, '')}`;
  const n = values.length;
  if (n < 2) return null;

  const pad = 2;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => pad + (i / (n - 1)) * (width - pad * 2);
  const y = (v: number) => pad + (1 - (v - min) / span) * (height - pad * 2);

  const pts: Pt[] = values.map((v, i) => [x(i), y(v)]);
  const line = smoothPath(pts);
  const area = `${line} L${x(n - 1).toFixed(2)} ${height} L${x(0).toFixed(2)} ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   AREA CHART (con banda de rango y tooltip al pasar el cursor / tocar)
──────────────────────────────────────────────────────────────────────────── */

const W = 640;
const H = 240;
const ML = 44;
const MR = 16;
const MT = 14;
const MB = 30;
const PW = W - ML - MR;
const PH = H - MT - MB;

export function AreaChart({
  values,
  labels,
  color,
  unit,
  decimals = 0,
  band,
}: {
  values: number[];
  labels: string[];
  color: string;
  unit: string;
  decimals?: number;
  band?: [number, number];
}) {
  const uid = useId().replace(/:/g, '');
  const mounted = useMounted();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const n = values.length;
  if (n < 2) return null;

  const dataMin = Math.min(...values);
  const dataMax = Math.max(...values);
  let lo = dataMin;
  let hi = dataMax;
  if (band) {
    lo = Math.min(lo, band[0]);
    hi = Math.max(hi, band[1]);
  }
  const pad = (hi - lo || 1) * 0.15;
  lo -= pad;
  hi += pad;
  if (dataMin >= 0 && (!band || band[0] >= 0) && lo < 0) lo = 0;

  const x = (i: number) => ML + (i / (n - 1)) * PW;
  const y = (v: number) => MT + (1 - (v - lo) / (hi - lo)) * PH;

  const pts: Pt[] = values.map((v, i) => [x(i), y(v)]);
  const line = smoothPath(pts);
  const area = `${line} L${x(n - 1).toFixed(2)} ${MT + PH} L${x(0).toFixed(2)} ${MT + PH} Z`;
  const ticks = Array.from({ length: 5 }, (_, k) => lo + ((hi - lo) * k) / 4);
  const step = Math.ceil(n / 6);
  const fmt = (v: number) => v.toFixed(decimals);

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const el = svgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - ML) / PW) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, i)));
  };

  let tooltip = null;
  if (hover !== null) {
    const hx = x(hover);
    const hy = y(values[hover]);
    const bw = 96;
    const bh = 40;
    const bx = Math.min(W - MR - bw, Math.max(ML, hx - bw / 2));
    const by = hy - bh - 12 < MT ? hy + 12 : hy - bh - 12;
    tooltip = (
      <g pointerEvents="none">
        <line x1={hx} x2={hx} y1={MT} y2={MT + PH} stroke={tint(color, 0.35)} strokeDasharray="3 3" />
        <circle cx={hx} cy={hy} r="5" fill="#fff" stroke={color} strokeWidth="2.5" />
        <rect x={bx} y={by} width={bw} height={bh} rx="10" fill="#1f2a24" opacity="0.94" />
        <text x={bx + bw / 2} y={by + 17} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">
          {fmt(values[hover])} {unit}
        </text>
        <text x={bx + bw / 2} y={by + 31} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.7)">
          {labels[hover] ?? ''}
        </text>
      </g>
    );
  }

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      className="block h-auto w-full select-none"
      style={{ touchAction: 'pan-y' }}
      role="img"
      aria-label={`Gráfica de ${n} lecturas en ${unit}`}
      onPointerMove={onMove}
      onPointerDown={onMove}
      onPointerLeave={() => setHover(null)}
    >
      <defs>
        <linearGradient id={`area-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Cuadrícula + eje Y */}
      {ticks.map((t) => (
        <g key={t}>
          <line x1={ML} x2={W - MR} y1={y(t)} y2={y(t)} stroke="#eceae4" strokeWidth="1" />
          <text x={ML - 8} y={y(t) + 4} textAnchor="end" fontSize="10.5" fill="#a8a29e">
            {fmt(t)}
          </text>
        </g>
      ))}

      {/* Banda de rango normal */}
      {band && (
        <g>
          <rect
            x={ML}
            y={y(band[1])}
            width={PW}
            height={Math.max(0, y(band[0]) - y(band[1]))}
            fill={tint(color, 0.09)}
          />
          <line x1={ML} x2={W - MR} y1={y(band[1])} y2={y(band[1])} stroke={tint(color, 0.35)} strokeDasharray="4 4" />
          <line x1={ML} x2={W - MR} y1={y(band[0])} y2={y(band[0])} stroke={tint(color, 0.35)} strokeDasharray="4 4" />
        </g>
      )}

      {/* Área y línea */}
      <path
        d={area}
        fill={`url(#area-${uid})`}
        style={{ opacity: mounted ? 1 : 0, transition: 'opacity 900ms ease-out 300ms' }}
      />
      <path
        d={line}
        pathLength={1}
        fill="none"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          strokeDasharray: 1,
          strokeDashoffset: mounted ? 0 : 1,
          transition: 'stroke-dashoffset 1.2s ease-out',
        }}
      />

      {/* Último punto (lectura actual) */}
      <circle
        cx={x(n - 1)}
        cy={y(values[n - 1])}
        r="4.5"
        fill="#fff"
        stroke={color}
        strokeWidth="2.5"
        style={{ opacity: mounted ? 1 : 0, transition: 'opacity 400ms ease-out 1s' }}
      />

      {/* Eje X */}
      {labels.map((label, i) =>
        (n - 1 - i) % step === 0 ? (
          <text
            key={`${label}-${i}`}
            x={x(i)}
            y={H - 8}
            textAnchor={i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle'}
            fontSize="10.5"
            fill="#a8a29e"
          >
            {label}
          </text>
        ) : null,
      )}

      {tooltip}
    </svg>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   RING GAUGE
──────────────────────────────────────────────────────────────────────────── */

export function RingGauge({
  value,
  color,
  size = 104,
  caption,
}: {
  value: number;
  color: string;
  size?: number;
  caption?: string;
}) {
  const mounted = useMounted();
  const shown = useCountUp(value, 1100);
  const stroke = Math.max(8, size * 0.1);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const target = Math.min(1, Math.max(0, value / 100));

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        className="-rotate-90"
        style={{ filter: `drop-shadow(0 0 6px ${tint(color, 0.3)})` }}
        aria-hidden="true"
      >
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tint(color, 0.15)} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={mounted ? c * (1 - target) : c}
          style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-none">
        <div>
          <strong className="block font-extrabold tabular-nums text-ink" style={{ fontSize: size * 0.26 }}>
            {Math.round(shown)}
            <small className="font-bold" style={{ fontSize: size * 0.14 }}>%</small>
          </strong>
          {caption && (
            <span
              className="mt-1 block font-bold uppercase tracking-widest text-stone-500"
              style={{ fontSize: Math.max(9, size * 0.09) }}
            >
              {caption}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   HONEYCOMB (panal decorativo)
──────────────────────────────────────────────────────────────────────────── */

const DEFAULT_PALETTE = ['#f3c04a', '#f7d77e', '#fbe7ae', '#e8a82e'];

export function Honeycomb({
  className,
  palette = DEFAULT_PALETTE,
}: {
  className?: string;
  palette?: string[];
}) {
  const R = 22;
  const w = Math.sqrt(3) * R;
  const cols = 10;
  const rows = 6;
  const vbW = cols * w + w / 2;
  const vbH = (rows - 1) * 1.5 * R + 2 * R;

  const cells: { key: string; points: string; fill?: string; stroke?: string; opacity: number }[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const seed = (row * 7 + col * 13 + row * col * 3) % 11;
      if (seed >= 8) continue; // huecos para que se vea orgánico

      const cx = col * w + w / 2 + (row % 2 ? w / 2 : 0);
      const cy = row * 1.5 * R + R;
      const points = Array.from({ length: 6 }, (_, k) => {
        const a = (Math.PI / 180) * (60 * k - 30);
        return `${(cx + (R - 1.5) * Math.cos(a)).toFixed(2)},${(cy + (R - 1.5) * Math.sin(a)).toFixed(2)}`;
      }).join(' ');

      const fade = 0.25 + 0.75 * (col / (cols - 1)); // se desvanece hacia la izquierda
      const color = palette[seed % palette.length];

      cells.push(
        seed < 4
          ? { key: `${row}-${col}`, points, fill: color, opacity: 0.55 * fade }
          : { key: `${row}-${col}`, points, stroke: color, opacity: 0.8 * fade },
      );
    }
  }

  return (
    <svg
      viewBox={`0 0 ${vbW.toFixed(1)} ${vbH.toFixed(1)}`}
      preserveAspectRatio="xMaxYMin meet"
      className={className}
      aria-hidden="true"
    >
      {cells.map((c) => (
        <polygon
          key={c.key}
          points={c.points}
          fill={c.fill ?? 'none'}
          stroke={c.stroke ?? 'none'}
          strokeWidth="1.6"
          strokeLinejoin="round"
          opacity={c.opacity}
        />
      ))}
    </svg>
  );
}