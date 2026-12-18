'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Download,
  Droplets,
  Scale,
  Thermometer,
  Volume2,
  type LucideIcon,
} from 'lucide-react';
import { SurfaceCard } from './ui';

type Period = '24 h' | '7 días' | '14 días';
type VariableKey = 'temperatura' | 'humedad' | 'peso' | 'sonido' | 'camara';
type HiveCode = 'todas' | 'SM-001' | 'SM-002' | 'SM-003';

interface VariableConfig {
  key: VariableKey;
  label: string;
  unit: string;
  color: string;
  tone: Tone;
  icon: LucideIcon;
  optimalLabel: string;
  band?: [number, number];
  domain: [number, number];
  series: Record<Period, number[]>;
  kpiValue: Record<Period, string>;
  kpiPct: Record<Period, number>;
  kpiBadge: string;
}

const TONES = {
  blue: { grad: 'from-[#2F5F94] to-[#68A2D6]', dot: 'bg-[#2F5F94]' },
  green: { grad: 'from-[#1F4E2E] to-[#3F9462]', dot: 'bg-[#2E7D4F]' },
  orange: { grad: 'from-[#BF6C18] to-[#E7A552]', dot: 'bg-[#D9822B]' },
  red: { grad: 'from-[#963838] to-[#DB746E]', dot: 'bg-[#C85A53]' },
} as const;
type Tone = keyof typeof TONES;

const PERIODS: Period[] = ['24 h', '7 días', '14 días'];

const LABELS: Record<Period, string[]> = {
  '24 h': [
    '00:00', '02:00', '04:00', '06:00', '08:00', '10:00',
    '12:00', '14:00', '16:00', '18:00', '20:00', '22:00',
  ],
  '7 días': [
    'Lun 00h', 'Lun 12h', 'Mar 00h', 'Mar 12h', 'Mié 00h', 'Mié 12h',
    'Jue 00h', 'Jue 12h', 'Vie 00h', 'Vie 12h', 'Sáb 00h', 'Dom',
  ],
  '14 días': [
    'D-13', 'D-12', 'D-11', 'D-10', 'D-9', 'D-8',
    'D-7', 'D-6', 'D-5', 'D-4', 'D-2', 'Hoy',
  ],
};

const HIVE_FACTOR: Record<HiveCode, number> = {
  todas: 1,
  'SM-001': 1.02,
  'SM-002': 0.98,
  'SM-003': 0.95,
};

const VARIABLES: Record<VariableKey, VariableConfig> = {
  temperatura: {
    key: 'temperatura',
    label: 'Temperatura',
    unit: '°C',
    color: '#C85A53',
    tone: 'red',
    icon: Thermometer,
    optimalLabel: '33 – 36 °C',
    band: [33, 36],
    domain: [30.5, 37.5],
    series: {
      '24 h': [33.9, 33.6, 33.4, 33.7, 34.3, 34.9, 35.4, 35.7, 35.3, 34.8, 34.4, 34.1],
      '7 días': [34.1, 34.8, 34.3, 35.1, 34.0, 34.7, 34.5, 35.3, 34.6, 35.0, 34.4, 34.6],
      '14 días': [33.8, 34.2, 34.5, 34.1, 33.9, 34.6, 34.8, 35.1, 34.7, 34.4, 34.6, 34.7],
    },
    kpiValue: { '24 h': '34,5 °C', '7 días': '34,7 °C', '14 días': '34,4 °C' },
    kpiPct: { '24 h': 95, '7 días': 94, '14 días': 92 },
    kpiBadge: 'Nido OK',
  },
  humedad: {
    key: 'humedad',
    label: 'Humedad',
    unit: '%',
    color: '#2F5F94',
    tone: 'blue',
    icon: Droplets,
    optimalLabel: '50 – 70 %',
    band: [50, 70],
    domain: [46, 84],
    series: {
      '24 h': [73, 75, 76, 72, 66, 60, 56, 54, 58, 64, 69, 72],
      '7 días': [70, 58, 72, 59, 74, 61, 68, 57, 69, 60, 67, 65],
      '14 días': [69, 67, 71, 66, 65, 68, 72, 66, 64, 67, 66, 65],
    },
    kpiValue: { '24 h': '67 %', '7 días': '66 %', '14 días': '67 %' },
    kpiPct: { '24 h': 88, '7 días': 86, '14 días': 85 },
    kpiBadge: 'Estable',
  },
  peso: {
    key: 'peso',
    label: 'Peso',
    unit: 'kg',
    color: '#2E7D4F',
    tone: 'green',
    icon: Scale,
    optimalLabel: '+0,5 a +3 kg/día',
    domain: [26.5, 34.5],
    series: {
      '24 h': [29.1, 29.05, 29.02, 29.0, 29.18, 29.34, 29.46, 29.52, 29.49, 29.44, 29.42, 29.45],
      '7 días': [28.3, 28.42, 28.5, 28.68, 28.74, 28.92, 29.0, 29.18, 29.26, 29.38, 29.44, 29.52],
      '14 días': [27.0, 27.25, 27.48, 27.7, 27.95, 28.18, 28.42, 28.65, 28.88, 29.12, 29.35, 29.55],
    },
    kpiValue: { '24 h': '+0,35 kg', '7 días': '+1,22 kg', '14 días': '+2,55 kg' },
    kpiPct: { '24 h': 84, '7 días': 91, '14 días': 95 },
    kpiBadge: 'Flujo',
  },
  sonido: {
    key: 'sonido',
    label: 'Sonido',
    unit: 'Hz',
    color: '#D9822B',
    tone: 'orange',
    icon: Volume2,
    optimalLabel: '100 – 600 Hz',
    band: [100, 600],
    domain: [180, 500],
    series: {
      '24 h': [275, 265, 260, 285, 345, 395, 420, 405, 370, 330, 300, 285],
      '7 días': [290, 360, 305, 385, 315, 410, 330, 395, 320, 375, 340, 335],
      '14 días': [285, 310, 340, 325, 355, 370, 345, 360, 350, 338, 342, 336],
    },
    kpiValue: { '24 h': '330 Hz', '7 días': '352 Hz', '14 días': '336 Hz' },
    kpiPct: { '24 h': 89, '7 días': 87, '14 días': 86 },
    kpiBadge: 'FFT OK',
  },
  camara: {
    key: 'camara',
    label: 'Cámara IA',
    unit: 'ab/min',
    color: '#1F4E2E',
    tone: 'green',
    icon: Camera,
    optimalLabel: 'Tráfico estable',
    domain: [0, 72],
    series: {
      '24 h': [4, 2, 3, 14, 38, 56, 64, 61, 52, 31, 11, 5],
      '7 días': [36, 54, 39, 58, 35, 60, 42, 57, 44, 55, 48, 46],
      '14 días': [38, 44, 49, 42, 47, 52, 45, 48, 51, 46, 47, 46],
    },
    kpiValue: { '24 h': '31 /min', '7 días': '48 /min', '14 días': '46 /min' },
    kpiPct: { '24 h': 83, '7 días': 92, '14 días': 90 },
    kpiBadge: 'IA activa',
  },
};

const VARIABLE_ORDER: VariableKey[] = ['temperatura', 'humedad', 'peso', 'sonido', 'camara'];

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fn = () => setReduced(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);

  return reduced;
}

function useCountUp(target: number, duration = 850) {
  const reduced = usePrefersReducedMotion();
  const [val, setVal] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    let raf = 0;
    const origin = from.current;

    if (reduced) {
      raf = requestAnimationFrame(() => {
        setVal(target);
        from.current = target;
      });
      return () => cancelAnimationFrame(raf);
    }

    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(origin + (target - origin) * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        from.current = target;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduced]);

  return val;
}

function useMounted(delay = 80) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setMounted(true), delay);
    return () => window.clearTimeout(id);
  }, [delay]);

  return mounted;
}

function buildSmoothPath(points: { x: number; y: number }[]) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function Ring({
  pct,
  size = 60,
  stroke = 5.5,
  delay = 160,
  children,
}: {
  pct: number;
  size?: number;
  stroke?: number;
  delay?: number;
  children?: React.ReactNode;
}) {
  const mounted = useMounted(delay);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - (mounted ? Math.min(100, Math.max(0, pct)) : 0) / 100);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.28)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="white"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1.1s cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-white">{children}</div>
    </div>
  );
}

function GradientKpi({
  cfg,
  value,
  pct,
  selected,
  onClick,
}: {
  cfg: VariableConfig;
  value: string;
  pct: number;
  selected: boolean;
  onClick: () => void;
}) {
  const Icon = cfg.icon;
  const shownPct = useCountUp(pct);
  const tone = TONES[cfg.tone];

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br px-4 py-3.5 text-left text-white shadow-[0_8px_24px_-12px_rgba(0,0,0,.35)] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(0,0,0,.42)]"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${tone.grad}`}
      />
      <div className="relative flex items-center gap-3">
        <Ring pct={pct} delay={180}>
          <Icon className="h-5 w-5" />
        </Ring>
        <div className="min-w-0">
          <div className="truncate text-xl font-extrabold leading-none tabular-nums">{value}</div>
          <div className="mt-1 truncate text-xs font-semibold text-white/95">{cfg.label}</div>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-stone-800 shadow-sm">
            <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
            {cfg.kpiBadge}
            <span className="font-semibold text-stone-500">{shownPct} %</span>
          </span>
        </div>
      </div>
    </button>
  );
}

export function ReportsView() {
  const [period, setPeriod] = useState<Period>('7 días');
  const [hive, setHive] = useState<HiveCode>('todas');
  const [activeVar, setActiveVar] = useState<VariableKey>('temperatura');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const factor = HIVE_FACTOR[hive];

  const scaledSeries = useMemo(() => {
    const out = {} as Record<VariableKey, number[]>;
    for (const key of VARIABLE_ORDER) {
      out[key] = VARIABLES[key].series[period].map((v) => Number((v * factor).toFixed(1)));
    }
    return out;
  }, [period, factor]);

  const primary = VARIABLES[activeVar];
  const primaryValues = scaledSeries[activeVar];
  const labels = LABELS[period];

  const stats = useMemo(() => {
    const min = Math.min(...primaryValues);
    const max = Math.max(...primaryValues);
    const avg = primaryValues.reduce((acc, v) => acc + v, 0) / primaryValues.length;
    const delta = primaryValues[primaryValues.length - 1] - primaryValues[0];
    return { min, max, avg, delta };
  }, [primaryValues]);

  const exportCsv = () => {
    const rows = ['Periodo,Colmena,Etiqueta,Temperatura_C,Humedad_Pct,Peso_Kg,Sonido_Hz,Camara_Ab_Min'];
    labels.forEach((lbl, idx) => {
      rows.push(
        [
          period,
          hive,
          lbl,
          scaledSeries.temperatura[idx],
          scaledSeries.humedad[idx],
          scaledSeries.peso[idx],
          scaledSeries.sonido[idx],
          scaledSeries.camara[idx],
        ].join(',')
      );
    });
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smarthive-reportes-${hive.toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const W = 620;
  const H = 220;
  const padL = 46;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const [rawMin, rawMax] = primary.domain;
  const dMin = Math.min(rawMin, ...primaryValues);
  const dMax = Math.max(rawMax, ...primaryValues);
  const span = Math.max(0.1, dMax - dMin);

  const toY = (v: number) => padT + (1 - (v - dMin) / span) * plotH;
  const toX = (i: number) => padL + (i / Math.max(1, primaryValues.length - 1)) * plotW;

  const points = primaryValues.map((v, i) => ({ x: toX(i), y: toY(v), v, label: labels[i] }));
  const smoothPath = buildSmoothPath(points);
  const areaPath = points.length
    ? `${smoothPath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
    : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const value = dMin + t * span;
    return { value, y: padT + (1 - t) * plotH };
  });

  const bandRect = primary.band
    ? {
        yTop: toY(Math.min(dMax, primary.band[1])),
        yBot: toY(Math.max(dMin, primary.band[0])),
      }
    : null;

  const activePoint = hoverIdx !== null ? points[hoverIdx] : points[points.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            className="text-[18px] font-bold tracking-wide text-[#1A261E] sm:text-[20px]"
            style={{ fontFamily: "'LemonMilk', sans-serif" }}
          >
            Reportes y tendencias
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Histórico multi-variable de temperatura, humedad, peso, sonido y cámara IA · Finca Santa Marta.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex w-fit items-center gap-2 rounded-full bg-[#1F4E2E] px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#256338]"
        >
          <Download className="h-4 w-4" /> Exportar CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {VARIABLE_ORDER.map((key) => {
          const cfg = VARIABLES[key];
          return (
            <GradientKpi
              key={key}
              cfg={cfg}
              value={cfg.kpiValue[period]}
              pct={cfg.kpiPct[period]}
              selected={activeVar === key}
              onClick={() => {
                setActiveVar(key);
                setHoverIdx(null);
              }}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SurfaceCard
          className="lg:col-span-8"
          title={`Serie histórica · ${primary.label}`}
          subtitle={`Rango óptimo: ${primary.optimalLabel} · Ventana: ${period}`}
          icon={Activity}
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-full bg-[#F3F1EA] p-1">
                {(['todas', 'SM-001', 'SM-002', 'SM-003'] as HiveCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setHive(code)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                      hive === code ? 'bg-[#1F4E2E] text-white' : 'text-stone-600 hover:text-[#1A261E]'
                    }`}
                  >
                    {code === 'todas' ? '3 colmenas' : code}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 rounded-full bg-[#F3F1EA] p-1">
                {PERIODS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setPeriod(p);
                      setHoverIdx(null);
                    }}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                      period === p ? 'bg-[#1F4E2E] text-white' : 'text-stone-600 hover:text-[#1A261E]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-3 font-semibold text-stone-700">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: primary.color }} />
                  {primary.label} ({primary.unit})
                </span>
                {activePoint && (
                  <span className="rounded-full bg-[#FAF9F5] px-2.5 py-0.5 text-[10px] font-bold text-[#1A261E] ring-1 ring-stone-200 tabular-nums">
                    {activePoint.label}: {activePoint.v.toFixed(1)} {primary.unit}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 tabular-nums text-stone-500">
                <span>Mín: <strong className="text-[#1A261E]">{stats.min.toFixed(1)}</strong></span>
                <span>Prom: <strong className="text-[#1A261E]">{stats.avg.toFixed(1)}</strong></span>
                <span>Máx: <strong className="text-[#1A261E]">{stats.max.toFixed(1)}</strong></span>
                <span>
                  Δ:{' '}
                  <strong className={stats.delta >= 0 ? 'text-[#2E7D4F]' : 'text-[#C85A53]'}>
                    {stats.delta >= 0 ? '+' : ''}
                    {stats.delta.toFixed(1)}
                  </strong>
                </span>
              </div>
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-60 w-full select-none overflow-visible"
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="rep-area-grad" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={primary.color} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={primary.color} stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {bandRect && (
                <rect
                  x={padL}
                  y={Math.min(bandRect.yTop, bandRect.yBot)}
                  width={plotW}
                  height={Math.max(6, Math.abs(bandRect.yBot - bandRect.yTop))}
                  rx="8"
                  fill="#2E7D4F"
                  opacity="0.1"
                />
              )}

              {yTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={padL}
                    y1={tick.y}
                    x2={W - padR}
                    y2={tick.y}
                    stroke="#E7E5E4"
                    strokeDasharray={idx === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={tick.y + 3.5}
                    textAnchor="end"
                    fontSize="9.5"
                    fill="#78716C"
                  >
                    {tick.value.toFixed(primary.unit === 'Hz' || primary.unit === 'ab/min' || primary.unit === '%' ? 0 : 1)}
                  </text>
                </g>
              ))}

              <path d={areaPath} fill="url(#rep-area-grad)" />

              <path
                d={smoothPath}
                fill="none"
                stroke={primary.color}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {activePoint && (
                <line
                  x1={activePoint.x}
                  y1={padT}
                  x2={activePoint.x}
                  y2={padT + plotH}
                  stroke={primary.color}
                  strokeOpacity="0.35"
                  strokeDasharray="4 4"
                  strokeWidth="1.2"
                />
              )}

              {points.map((pt, i) => {
                const isFocused = hoverIdx === i || (hoverIdx === null && i === points.length - 1);
                const showLabel = i % 2 === 0 || i === points.length - 1;
                return (
                  <g
                    key={pt.label}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverIdx(i)}
                    onFocus={() => setHoverIdx(i)}
                  >
                    <rect
                      x={pt.x - plotW / (points.length * 2)}
                      y={padT}
                      width={Math.max(16, plotW / points.length)}
                      height={plotH}
                      fill="transparent"
                    />
                    {isFocused && (
                      <circle cx={pt.x} cy={pt.y} r="8" fill={primary.color} opacity="0.18" />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isFocused ? 4.8 : 3.2}
                      fill="#FFFFFF"
                      stroke={primary.color}
                      strokeWidth={isFocused ? 2.6 : 2}
                    />
                    {showLabel && (
                      <text
                        x={pt.x}
                        y={H - 8}
                        textAnchor="middle"
                        fontSize="9.5"
                        fill={isFocused ? '#1A261E' : '#78716C'}
                        fontWeight={isFocused ? '700' : '500'}
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </SurfaceCard>

        <SurfaceCard
          className="lg:col-span-4"
          title="Comparativa de 5 variables"
          subtitle="Último registro normalizado por colmena."
          icon={Scale}
        >
          <div className="space-y-3">
            {VARIABLE_ORDER.map((key) => {
              const cfg = VARIABLES[key];
              const Icon = cfg.icon;
              const vals = scaledSeries[key];
              const latest = vals[vals.length - 1];
              const prev = vals[vals.length - 2] ?? latest;
              const diff = latest - prev;
              const [minD, maxD] = cfg.domain;
              const pct = Math.min(100, Math.max(8, Math.round(((latest - minD) / (maxD - minD)) * 100)));

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setActiveVar(key);
                    setHoverIdx(null);
                  }}
                  className={`w-full rounded-2xl border p-3 text-left transition ${
                    activeVar === key
                      ? 'border-[#1F4E2E]/40 bg-[#EAF3EC]/70'
                      : 'border-stone-100 bg-[#FAF9F5] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-bold text-[#1A261E]">
                      <Icon className="h-3.5 w-3.5" style={{ color: cfg.color }} />
                      {cfg.label}
                    </span>
                    <span className="flex items-center gap-1.5 font-extrabold tabular-nums text-[#1A261E]">
                      {latest.toFixed(1)} {cfg.unit}
                      <span
                        className={`text-[10px] font-semibold ${
                          diff >= 0 ? 'text-[#2E7D4F]' : 'text-[#C85A53]'
                        }`}
                      >
                        {diff >= 0 ? '+' : ''}
                        {diff.toFixed(1)}
                      </span>
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200/70">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, background: cfg.color }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}