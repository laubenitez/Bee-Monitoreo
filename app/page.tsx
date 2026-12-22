'use client';

import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import Image from 'next/image';
import { Style_Script } from 'next/font/google';
import {
  ArrowRight,
  Bell,
  Boxes,
  Camera,
  ChartColumnIncreasing,
  ChevronDown,
  ClipboardCheck,
  Cpu,
  Droplet,
  Flower2,
  Hexagon,
  Home,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Settings,
  Signal,
  Thermometer,
  Volume2,
} from 'lucide-react';
import { EnvironmentalChart } from '@/components/EnvironmentalChart';
import { RecentAlertsCard } from '@/components/RecentAlertsCard';
import { AreaChart, Honeycomb, RingGauge, Sparkline, tint } from '@/components/dashboard/charts';
import { Reveal, useCountUp, useMounted } from '@/components/dashboard/motion';
import SectionViews from './components/SectionViews';
import type { EnvironmentalPoint, RecentAlert, TimeRange } from '@/types/telemetry';

const styleScript = Style_Script({
  subsets: ['latin'],
  weight: '400',
});

/* ────────────────────────────────────────────────────────────────────────────
   DATOS DE DEMOSTRACIÓN
   Ajusta los códigos de HIVES para que coincidan con las 3 colmenas de las
   otras pantallas. KPIs, promedios, salud y curvas se calculan solos.
──────────────────────────────────────────────────────────────────────────── */

const DATA_BY_RANGE: Record<TimeRange, EnvironmentalPoint[]> = {
  '24h': [
    { timestamp: '00:00', temperatura: 33.1, humedad: 64 },
    { timestamp: '02:00', temperatura: 32.9, humedad: 62 },
    { timestamp: '04:00', temperatura: 32.7, humedad: 62 },
    { timestamp: '06:00', temperatura: 33.2, humedad: 65 },
    { timestamp: '08:00', temperatura: 33.9, humedad: 68 },
    { timestamp: '10:00', temperatura: 34.6, humedad: 71 },
    { timestamp: '12:00', temperatura: 35.2, humedad: 74 },
    { timestamp: '14:00', temperatura: 34.9, humedad: 73 },
    { timestamp: '16:00', temperatura: 34.1, humedad: 71 },
    { timestamp: '18:00', temperatura: 33.3, humedad: 67 },
    { timestamp: '20:00', temperatura: 32.8, humedad: 66 },
    { timestamp: '22:00', temperatura: 32.4, humedad: 67 },
    { timestamp: '24:00', temperatura: 32.5, humedad: 68 },
  ],
  '7d': [
    { timestamp: 'Lun', temperatura: 34.2, humedad: 66 },
    { timestamp: 'Mar', temperatura: 34.5, humedad: 68 },
    { timestamp: 'Mié', temperatura: 33.9, humedad: 71 },
    { timestamp: 'Jue', temperatura: 34.8, humedad: 65 },
    { timestamp: 'Vie', temperatura: 35.1, humedad: 63 },
    { timestamp: 'Sáb', temperatura: 34.4, humedad: 69 },
    { timestamp: 'Dom', temperatura: 34.0, humedad: 67 },
  ],
  '30d': [
    { timestamp: 'Sem 1', temperatura: 34.1, humedad: 67 },
    { timestamp: 'Sem 2', temperatura: 34.6, humedad: 65 },
    { timestamp: 'Sem 3', temperatura: 33.8, humedad: 72 },
    { timestamp: 'Sem 4', temperatura: 34.4, humedad: 68 },
  ],
};

const SAMPLE_ALERTS: RecentAlert[] = [
  {
    id: 'al-1',
    colmenaCodigo: 'SM-003',
    tipo: 'temperatura_alta',
    titulo: 'Temperatura elevada',
    detalleLectura: '36.8 °C',
    accionSugerida: 'Revisar colmena',
    haceCuanto: 'Hace 15 min',
    severidad: 'critica',
  },
  {
    id: 'al-2',
    colmenaCodigo: 'SM-001',
    tipo: 'sin_comunicacion',
    titulo: 'Celda de carga sin lectura',
    detalleLectura: 'Último reporte: 50 min',
    accionSugerida: 'Verificar conectividad',
    haceCuanto: 'Hace 50 min',
    severidad: 'advertencia',
  },
  {
    id: 'al-3',
    colmenaCodigo: 'SM-002',
    tipo: 'bateria_baja',
    titulo: 'Batería baja',
    detalleLectura: '18 %',
    accionSugerida: 'Revisar alimentación',
    haceCuanto: 'Hace 3 h',
    severidad: 'advertencia',
  },
];

type HiveStatus = 'Conectada' | 'Revisar' | 'Sin conexión';
type VarKey = 'temperatura' | 'humedad' | 'sonido' | 'actividad' | 'peso';

type Hive = { code: string; status: HiveStatus } & Record<VarKey, number>;

const HIVES: Hive[] = [
  { code: 'SM-001', status: 'Conectada', temperatura: 34.5, humedad: 65, sonido: 248, actividad: 38, peso: 41.8 },
  { code: 'SM-002', status: 'Conectada', temperatura: 35.1, humedad: 62, sonido: 252, actividad: 41, peso: 43.2 },
  { code: 'SM-003', status: 'Revisar', temperatura: 36.8, humedad: 78, sonido: 285, actividad: 27, peso: 39.6 },
];

interface VariableDef {
  key: VarKey;
  name: string;
  short: string;
  subtitle: string;
  icon: LucideIcon;
  /** Color propio de la variable: se usa en pestañas, gráficas y chips. */
  color: string;
  unit: string;
  decimals: number;
  range?: [number, number];
  rangeLabel: string;
  measures: string;
  matters: string;
}

const VARIABLES: VariableDef[] = [
  {
    key: 'temperatura',
    name: 'Temperatura',
    short: 'Temp.',
    subtitle: 'Temperatura de cría',
    icon: Thermometer,
    color: '#e0553a',
    unit: '°C',
    decimals: 1,
    range: [32, 36.5],
    rangeLabel: 'Banda normal de cría: 32 – 36,5 °C',
    measures: 'Temperatura interna de la zona de cría, medida con un sensor dentro de la colmena.',
    matters:
      'Las abejas mantienen la cría entre 32 y 36,5 °C. Salir de esa banda afecta el desarrollo de las larvas y es una de las primeras señales de problema.',
  },
  {
    key: 'humedad',
    name: 'Humedad',
    short: 'Humedad',
    subtitle: 'Humedad interna',
    icon: Droplet,
    color: '#2f80d1',
    unit: '%',
    decimals: 0,
    range: [50, 70],
    rangeLabel: 'Rango de referencia: 50 – 70 %',
    measures: 'Humedad relativa del aire dentro de la colmena.',
    matters:
      'Ayuda a detectar condensación o exceso de humedad, que favorece hongos y enfermedades, y a entender cómo la colonia regula su ambiente.',
  },
  {
    key: 'sonido',
    name: 'Sonido',
    short: 'Sonido',
    subtitle: 'Zumbido de la colonia',
    icon: Volume2,
    color: '#8b5cf6',
    unit: 'Hz',
    decimals: 0,
    range: [200, 300],
    rangeLabel: 'Rango de referencia: 200 – 300 Hz',
    measures: 'Frecuencia dominante del zumbido, captada por un micrófono dentro de la colmena.',
    matters:
      'Una colonia tranquila mantiene un zumbido estable. Cambios marcados pueden anticipar estrés, pérdida de reina o enjambrazón.',
  },
  {
    key: 'actividad',
    name: 'Cámara con IA',
    short: 'Cámara',
    subtitle: 'Actividad en la piquera',
    icon: Camera,
    color: '#0e9f9a',
    unit: '/min',
    decimals: 0,
    range: [25, 60],
    rangeLabel: 'Referencia: 25 – 60 abejas por minuto',
    measures: 'Una cámara con inteligencia artificial observa la piquera y estima cuántas abejas entran y salen por minuto.',
    matters:
      'La actividad refleja la fuerza de la colonia y el ritmo de pecoreo. Una caída frente a las otras colmenas merece una revisión.',
  },
  {
    key: 'peso',
    name: 'Peso',
    short: 'Peso',
    subtitle: 'Peso de la colmena',
    icon: Scale,
    color: '#d99a1e',
    unit: 'kg',
    decimals: 1,
    rangeLabel: 'Sin rango fijo · se interpreta por tendencia',
    measures: 'Peso total de la colmena, medido con celdas de carga bajo la base.',
    matters:
      'Su tendencia muestra la entrada de néctar, el consumo de reservas y el momento adecuado para cosechar.',
  },
];

/* Curvas de ejemplo de las últimas 24 h (12 puntos, uno cada 2 h). */
const HOURS = ['-22 h', '-20 h', '-18 h', '-16 h', '-14 h', '-12 h', '-10 h', '-8 h', '-6 h', '-4 h', '-2 h', 'Ahora'];

const BASE_SERIES: Record<VarKey, number[]> = {
  temperatura: [34.3, 34.0, 33.8, 34.2, 34.8, 35.4, 36.0, 35.9, 35.4, 34.9, 34.6, 34.5],
  humedad: [66, 67, 68, 67, 64, 61, 59, 60, 62, 64, 65, 65],
  sonido: [236, 234, 233, 238, 246, 255, 262, 258, 252, 247, 245, 248],
  actividad: [4, 3, 3, 6, 18, 34, 48, 52, 46, 40, 36, 38],
  peso: [41.2, 41.2, 41.1, 41.2, 41.4, 41.7, 42.0, 42.2, 42.1, 42.0, 41.9, 41.8],
};

/** Ajusta la curva base para que termine en la lectura actual de la colmena. */
function buildSeries(key: VarKey, current: number): number[] {
  const base = BASE_SERIES[key];
  const n = base.length;
  const delta = current - base[n - 1];
  return base.map((b, i) => Math.max(0, b + delta * (0.3 + (0.7 * i) / (n - 1))));
}

const HIVE_SERIES: Record<string, Record<VarKey, number[]>> = Object.fromEntries(
  HIVES.map((h) => [
    h.code,
    Object.fromEntries(VARIABLES.map((v) => [v.key, buildSeries(v.key, h[v.key])])) as Record<VarKey, number[]>,
  ]),
);

const AVG_SERIES = Object.fromEntries(
  VARIABLES.map((v) => [
    v.key,
    BASE_SERIES[v.key].map((_, i) => HIVES.reduce((acc, h) => acc + HIVE_SERIES[h.code][v.key][i], 0) / HIVES.length),
  ]),
) as Record<VarKey, number[]>;

/* ────────────────────────────────────────────────────────────────────────────
   HELPERS
──────────────────────────────────────────────────────────────────────────── */

const fmt = (value: number, decimals: number) => value.toFixed(decimals);
const isOut = (value: number, range?: [number, number]) =>
  range ? value < range[0] || value > range[1] : false;
const avgOf = (key: VarKey) => HIVES.reduce((acc, h) => acc + h[key], 0) / HIVES.length;

function domainFor(def: VariableDef): [number, number] {
  if (def.range) {
    const [a, b] = def.range;
    const pad = (b - a) * 0.6;
    return [a - pad, b + pad];
  }
  return [0, 60];
}

/** Salud del apiario: % de lecturas con rango definido que están dentro de su rango. */
const RANGED = VARIABLES.filter((v) => v.range);
const TOTAL_CHECKS = HIVES.length * RANGED.length;
const OK_CHECKS = HIVES.reduce(
  (acc, h) => acc + RANGED.filter((v) => !isOut(h[v.key], v.range)).length,
  0,
);
const HEALTH = Math.round((OK_CHECKS / TOTAL_CHECKS) * 100);
const HEALTH_COLOR = HEALTH >= 85 ? '#2d7a4f' : HEALTH >= 60 ? '#d9822b' : '#c85a53';

const HIVE_STATUS_STYLE: Record<HiveStatus, { pill: string; dot: string; strip: string }> = {
  Conectada: { pill: 'bg-mint text-forest', dot: 'bg-leaf', strip: 'from-leaf to-[#7fcf9c]' },
  Revisar: { pill: 'bg-[#fdf0dc] text-[#8a5214]', dot: 'bg-[#e08a1e] animate-pulse', strip: 'from-[#e08a1e] to-[#f5c76a]' },
  'Sin conexión': { pill: 'bg-[#fbe6e4] text-[#a63c3c]', dot: 'bg-danger animate-pulse', strip: 'from-danger to-[#f0948d]' },
};

/* ────────────────────────────────────────────────────────────────────────────
   NAVEGACIÓN
──────────────────────────────────────────────────────────────────────────── */

type NavItem = { label: string; icon: LucideIcon; badge?: string };

const ALERT_BADGE = String(SAMPLE_ALERTS.length);

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Monitoreo',
    items: [
      { label: 'Resumen', icon: Home },
      { label: 'Colmenas', icon: Boxes },
      { label: 'Sensores', icon: Signal },
      { label: 'Alertas', icon: Bell, badge: ALERT_BADGE },
    ],
  },
  {
    title: 'Gestión',
    items: [
      { label: 'Inspecciones', icon: ClipboardCheck },
      { label: 'Reportes', icon: ChartColumnIncreasing },
      { label: 'Configuración', icon: Settings },
    ],
  },
];

const MOBILE_NAV: NavItem[] = [
  { label: 'Inicio', icon: Home },
  { label: 'Colmenas', icon: Boxes },
  { label: 'Reportes', icon: ChartColumnIncreasing },
  { label: 'Alertas', icon: Bell, badge: ALERT_BADGE },
  { label: 'Más', icon: Menu },
];

const MORE_ITEMS: NavItem[] = [
  { label: 'Sensores', icon: Cpu },
  { label: 'Inspecciones', icon: ClipboardCheck },
  { label: 'Configuración', icon: Settings },
];

/* ────────────────────────────────────────────────────────────────────────────
   COMPONENTES DE PRESENTACIÓN
──────────────────────────────────────────────────────────────────────────── */

const KPI_TONES = {
  blue: { bg: 'from-[#2f6690] to-[#5b93c2]', dot: 'bg-[#2f6690]' },
  green: { bg: 'from-[#25724a] to-[#4c9b6b]', dot: 'bg-[#25724a]' },
  orange: { bg: 'from-[#c06a1c] to-[#eba94f]', dot: 'bg-[#c06a1c]' },
  red: { bg: 'from-[#a73a3a] to-[#d8665f]', dot: 'bg-[#a73a3a]' },
} as const;

function ProgressRing({ icon: Icon, progress }: { icon: LucideIcon; progress: number }) {
  const mounted = useMounted();
  const r = 26;
  const c = 2 * Math.PI * r;
  const target = Math.min(1, Math.max(0, progress));
  return (
    <span className="relative grid h-16 w-16 shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="5" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="#fff"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={mounted ? c * (1 - target) : c}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <Icon size={24} strokeWidth={2.1} className="transition-transform duration-300 group-hover:scale-125 group-hover:-rotate-6" />
    </span>
  );
}

function KpiCard({
  icon,
  value,
  total,
  label,
  pill,
  percent,
  progress,
  tone,
}: {
  icon: LucideIcon;
  value: number;
  total?: number;
  label: string;
  pill: string;
  percent?: number;
  progress: number;
  tone: keyof typeof KPI_TONES;
}) {
  const t = KPI_TONES[tone];
  const shown = useCountUp(value, 900);
  return (
    <article
      className={`group relative flex h-full cursor-default items-center gap-4 overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-white shadow-[0_10px_22px_-12px_rgba(0,0,0,0.45)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_32px_-14px_rgba(0,0,0,0.55)] ${t.bg}`}
    >
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-1000 ease-out group-hover:translate-x-full" />

      <ProgressRing icon={icon} progress={progress} />
      <div className="relative min-w-0">
        <strong className="block text-[28px] font-extrabold italic leading-none tracking-wide">
          {Math.round(shown)}
          {total !== undefined && ` / ${total}`}
        </strong>
        <span className="mt-1 block text-sm text-white/90">{label}</span>
        <div className="mt-2 flex items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-ink">
            <i className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
            {pill}
          </span>
          {percent !== undefined && <span>{percent} %</span>}
        </div>
      </div>
    </article>
  );
}

function SectionTitle({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-3">
      <h2 className="font-lemon text-[15px] font-bold tracking-wide text-ink">{title}</h2>
      <p className="mt-1 text-sm text-stone-500">{description}</p>
    </div>
  );
}

function RangeBar({
  value,
  def,
  warn,
  large,
}: {
  value: number;
  def: VariableDef;
  warn: boolean;
  large?: boolean;
}) {
  const mounted = useMounted();
  const [lo, hi] = domainFor(def);
  const pct = (n: number) => Math.min(100, Math.max(0, ((n - lo) / (hi - lo)) * 100));
  const band = def.range ? { left: pct(def.range[0]), width: pct(def.range[1]) - pct(def.range[0]) } : null;

  return (
    <div className={`relative rounded-full bg-stone-100 ${large ? 'h-3' : 'h-2'}`}>
      {band ? (
        <span
          className="absolute inset-y-0 rounded-full"
          style={{ left: `${band.left}%`, width: `${band.width}%`, backgroundColor: tint(def.color, 0.22) }}
        />
      ) : (
        <span
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-1000 ease-out"
          style={{ width: mounted ? `${pct(value)}%` : '0%', backgroundColor: tint(def.color, 0.75) }}
        />
      )}
      {def.range && (
        <span
          className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow transition-[left] duration-1000 ease-out ${
            warn ? 'animate-pulse bg-danger' : ''
          }`}
          style={{ left: mounted ? `${pct(value)}%` : '0%', backgroundColor: warn ? undefined : def.color }}
        />
      )}
    </div>
  );
}

function VariableExplorer({ active, onChange }: { active: VarKey; onChange: (key: VarKey) => void }) {
  const [focus, setFocus] = useState<string | null>(null);

  const index = VARIABLES.findIndex((v) => v.key === active);
  const def = VARIABLES[index];
  const values = HIVES.map((h) => h[def.key]);
  const avg = avgOf(def.key);
  const outCount = values.filter((v) => isOut(v, def.range)).length;
  const avgWarn = isOut(avg, def.range);
  const animatedAvg = useCountUp(avg, 900);
  const chartValues = focus ? HIVE_SERIES[focus][def.key] : AVG_SERIES[def.key];

  return (
    <div>
      <div
        role="tablist"
        aria-label="Variables monitoreadas"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
      >
        {VARIABLES.map((v, i) => {
          const selected = v.key === active;
          const vOut = HIVES.some((h) => isOut(h[v.key], v.range));
          const Icon = v.icon;
          return (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(v.key)}
              style={
                selected
                  ? { background: `linear-gradient(135deg, ${v.color} 0%, ${tint(v.color, 0.78)} 100%)` }
                  : undefined
              }
              className={`group relative flex flex-col gap-2 overflow-hidden rounded-2xl border p-3.5 text-left transition duration-300 active:scale-[0.97] ${
                selected
                  ? 'border-transparent text-white shadow-lg'
                  : 'border-stone-200 bg-white text-ink hover:-translate-y-1 hover:shadow-lg'
              }`}
            >
              <span
                className={`absolute inset-x-3 top-0 h-1 origin-left rounded-b-full transition-transform duration-300 ${
                  selected ? 'scale-x-0' : 'scale-x-0 group-hover:scale-x-100'
                }`}
                style={{ backgroundColor: v.color }}
              />
              <span className="flex items-center justify-between">
                <span
                  className="grid h-9 w-9 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
                  style={
                    selected
                      ? { backgroundColor: 'rgba(255,255,255,0.2)', color: '#fff' }
                      : { backgroundColor: tint(v.color, 0.14), color: v.color }
                  }
                >
                  <Icon size={18} />
                </span>
                <span className={`text-[11px] font-bold tracking-widest ${selected ? 'text-white/70' : 'text-stone-300'}`}>
                  0{i + 1}
                </span>
              </span>
              <span className="font-lemon text-[11px] font-bold tracking-wide">{v.name.toUpperCase()}</span>
              <span className="flex items-end justify-between gap-2">
                <span className="text-xl font-extrabold leading-none">
                  {fmt(avgOf(v.key), v.decimals)}
                  <small className={`ml-0.5 text-[11px] font-semibold ${selected ? 'text-white/75' : 'text-stone-500'}`}>
                    {v.unit}
                  </small>
                </span>
                <i className={`mb-1 h-2 w-2 rounded-full ${vOut ? 'animate-pulse bg-[#e08a1e]' : 'bg-[#4cc27a]'}`} />
              </span>
              <Sparkline
                values={AVG_SERIES[v.key]}
                color={selected ? '#ffffff' : v.color}
                width={120}
                height={30}
                className="h-7 w-full"
              />
            </button>
          );
        })}
      </div>

      <div className="relative mt-4 overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
        <span
          className="absolute inset-x-0 top-0 h-1.5"
          style={{ background: `linear-gradient(90deg, ${def.color}, ${tint(def.color, 0.3)})` }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl"
          style={{ backgroundColor: tint(def.color, 0.14) }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 left-4 select-none font-lemon text-[130px] font-black leading-none sm:text-[170px]"
          style={{ color: tint(def.color, 0.07) }}
        >
          0{index + 1}
        </span>

        <div key={def.key} className="relative grid animate-fade-up gap-8 p-6 sm:p-8 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <div className="flex items-center gap-2.5" style={{ color: def.color }}>
              <def.icon size={20} />
              <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-stone-500">
                Variable 0{index + 1} · Promedio del apiario
              </span>
            </div>
            <h3 className="mt-3 font-lemon text-[30px] font-black leading-tight text-ink sm:text-[36px]">
              {def.name.toUpperCase()}
            </h3>
            <p className="mt-1 text-sm font-bold" style={{ color: def.color }}>
              {def.subtitle}
            </p>
            <p className="mt-2 flex items-center gap-2 text-sm">
              <i className={`h-2.5 w-2.5 rounded-full ${outCount ? 'animate-pulse bg-[#e08a1e]' : 'bg-leaf'}`} />
              <strong className="font-semibold text-ink">{outCount ? 'Atención' : 'Normal'}</strong>
              <span className="text-stone-500">
                {def.range
                  ? outCount === 0
                    ? `· Las ${HIVES.length} colmenas dentro del rango`
                    : `· ${outCount} ${outCount === 1 ? 'colmena fuera' : 'colmenas fuera'} de rango`
                  : '· Se interpreta por tendencia'}
              </span>
            </p>

            <div className="mt-6 flex items-end gap-2">
              <span className="text-[68px] font-black leading-none tabular-nums text-ink sm:text-[78px]">
                {fmt(animatedAvg, def.decimals)}
              </span>
              <span className="mb-2 text-2xl font-bold" style={{ color: def.color }}>
                {def.unit}
              </span>
            </div>
            <div className="mt-4 max-w-md">
              <RangeBar value={avg} def={def} warn={avgWarn} large />
              <p className="mt-2 text-xs text-stone-500">{def.rangeLabel}</p>
            </div>

            <dl className="mt-6 divide-y divide-stone-100 border-t border-stone-100">
              <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
                <dt className="text-[11px] font-bold uppercase tracking-[0.2em] text-stone-400">¿Qué mide?</dt>
                <dd className="text-sm text-stone-700">{def.measures}</dd>
              </div>
              <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
                <dt className="text-[11px] font-bold uppercase tracking-[0.2em] text-stone-400">¿Por qué importa?</dt>
                <dd className="text-sm text-stone-700">{def.matters}</dd>
              </div>
            </dl>
          </div>

          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-stone-500">
                Últimas 24 h · {focus ?? 'Promedio del apiario'}
              </p>
              {focus && (
                <button
                  type="button"
                  onClick={() => setFocus(null)}
                  className="rounded-full border border-stone-200 px-2.5 py-1 text-[11px] font-bold text-stone-600 transition hover:bg-stone-100 active:scale-95"
                >
                  Ver promedio
                </button>
              )}
            </div>
            <div className="rounded-2xl border border-stone-100 bg-white/80 p-3 backdrop-blur-sm">
              <AreaChart
                key={`${def.key}-${focus ?? 'avg'}`}
                values={chartValues}
                labels={HOURS}
                color={def.color}
                unit={def.unit}
                decimals={def.decimals}
                band={def.range}
              />
            </div>

            <p className="mb-3 mt-5 flex flex-wrap items-baseline justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.25em] text-stone-500">
              Por colmena
              <span className="text-[10px] font-medium normal-case tracking-normal text-stone-400">
                Toca una para ver su curva
              </span>
            </p>
            <ul className="flex flex-col gap-3">
              {HIVES.map((h, i) => {
                const val = h[def.key];
                const warn = isOut(val, def.range);
                const picked = focus === h.code;
                return (
                  <li key={h.code} className="animate-fade-up" style={{ animationDelay: `${120 + i * 90}ms` }}>
                    <button
                      type="button"
                      aria-pressed={picked}
                      onClick={() => setFocus(picked ? null : h.code)}
                      style={picked ? { boxShadow: `0 0 0 2px ${def.color}` } : undefined}
                      className="w-full rounded-2xl border border-stone-200 bg-white/90 p-4 text-left shadow-sm backdrop-blur-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99]"
                    >
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2.5 font-bold text-ink">
                          <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint text-forest">
                            <Hexagon size={18} />
                          </span>
                          {h.code}
                        </span>
                        <Sparkline
                          values={HIVE_SERIES[h.code][def.key]}
                          color={def.color}
                          width={96}
                          height={30}
                          className="hidden h-7 w-24 sm:block"
                        />
                        <span className="text-right">
                          <strong className={`text-xl font-extrabold tabular-nums ${warn ? 'text-[#a63c3c]' : 'text-ink'}`}>
                            {fmt(val, def.decimals)}
                            <small className="ml-0.5 text-xs font-semibold text-stone-500">{def.unit}</small>
                          </strong>
                          <span
                            className={`block text-[11px] font-semibold ${
                              !def.range ? 'text-stone-500' : warn ? 'text-[#a63c3c]' : 'text-leaf'
                            }`}
                          >
                            {!def.range ? 'En seguimiento' : warn ? 'Fuera de rango' : 'Normal'}
                          </span>
                        </span>
                      </div>
                      <RangeBar value={val} def={def} warn={warn} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
   PÁGINA
──────────────────────────────────────────────────────────────────────────── */

export default function HomePage() {
  const [range, setRange] = useState<TimeRange>('24h');
  const [activeNav, setActiveNav] = useState('Resumen');
  const [activeVar, setActiveVar] = useState<VarKey>('temperatura');
  const [showMore, setShowMore] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem('honeysight-sidebar') === 'collapsed') setCollapsed(true);
    } catch {
      /* sin almacenamiento disponible */
    }
  }, []);

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem('honeysight-sidebar', next ? 'collapsed' : 'expanded');
    } catch {
      /* sin almacenamiento disponible */
    }
  };

  const handleNavigation = (label: string) => {
    if (label === 'Más') {
      setShowMore((current) => !current);
      return;
    }
    setActiveNav(label === 'Inicio' ? 'Resumen' : label);
    setShowMore(false);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // KPIs derivados de los datos
  const totalHives = HIVES.length;
  const operativas = HIVES.filter((h) => h.status === 'Conectada').length;
  const enRevision = HIVES.filter((h) => h.status === 'Revisar').length;
  const criticas = SAMPLE_ALERTS.filter((a) => a.severidad === 'critica').length;
  const pct = (n: number) => Math.round((n / totalHives) * 100);

  const moreActive = MORE_ITEMS.some((i) => i.label === activeNav);

  return (
    <div className="min-h-screen bg-background">
      {/* ───────── Sidebar (escritorio) ───────── */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#d6e7d6] bg-gradient-to-b from-[#eef5ee] to-[#e2eee2] text-ink transition-[width] duration-300 ease-in-out max-[720px]:hidden ${
          collapsed ? 'w-[76px]' : 'w-[264px]'
        }`}
      >
        <div
          className={`flex shrink-0 border-b border-[#d6e7d6] ${
            collapsed ? 'flex-col items-center gap-2 py-3' : 'items-center justify-between gap-2 px-4 py-3'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavigation('Resumen')}
            aria-label="HoneySight, ir al resumen"
            className="group flex min-w-0 items-center gap-2.5 transition-transform duration-200 active:scale-95"
          >
            <Image
              src="/logo-smarthive.png"
              alt="Logo SmartHive"
              width={44}
              height={44}
              priority
              className="h-11 w-11 shrink-0 object-contain transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-110"
            />
            {!collapsed && (
              <span className="min-w-0 animate-fade-in text-left leading-none">
                <span className="flex items-baseline gap-0.5">
                  <span className={`${styleScript.className} text-[30px] font-normal text-honey`}>Honey</span>
                  <span className="text-[20px] font-extrabold text-forest">Sight</span>
                </span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Abrir menú lateral' : 'Cerrar menú lateral'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Abrir menú' : 'Cerrar menú'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-white/80 text-forest transition duration-200 hover:bg-[#d6e7d6] hover:shadow-sm active:scale-90"
          >
            {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
        </div>

        <nav className="flex-1 px-3 py-4" aria-label="Navegación principal">
          {NAV_GROUPS.map((group, gi) => (
            <div key={group.title} className={gi > 0 ? 'mt-4' : ''}>
              {collapsed ? (
                gi > 0 && <div className="mx-auto mb-3 h-px w-6 bg-line" />
              ) : (
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#6b8a73]">
                  {group.title}
                </p>
              )}
              {group.items.map(({ label, icon: Icon, badge }) => {
                const active = activeNav === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleNavigation(label)}
                    aria-current={active ? 'page' : undefined}
                    aria-label={collapsed ? label : undefined}
                    className={`group relative mb-1 flex h-11 w-full items-center gap-3 rounded-xl text-sm font-semibold transition duration-200 active:scale-[0.97] ${
                      collapsed ? 'justify-center' : 'px-3 hover:translate-x-0.5'
                    } ${
                      active
                        ? 'bg-white text-forest shadow-sm ring-1 ring-line'
                        : 'text-[#3d5a47] hover:bg-white/60 hover:text-forest'
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-2.5 h-6 w-1 origin-center rounded-r-full bg-honey transition-transform duration-300 ${
                        active ? 'scale-y-100' : 'scale-y-0'
                      }`}
                    />
                    <Icon
                      size={20}
                      strokeWidth={2.1}
                      className={`shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 ${
                        active ? 'scale-110' : ''
                      }`}
                    />
                    {!collapsed && <span>{label}</span>}
                    {badge &&
                      (collapsed ? (
                        <b className="absolute right-2.5 top-2 h-2 w-2 animate-pulse rounded-full bg-danger ring-2 ring-[#e9f2e9]" />
                      ) : (
                        <b className="ml-auto rounded-full bg-danger px-2 py-0.5 text-[10px] font-bold text-white transition-transform duration-200 group-hover:scale-110">
                          {badge}
                        </b>
                      ))}
                    {collapsed && (
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute left-full z-50 ml-3 -translate-x-1 whitespace-nowrap rounded-lg bg-forest px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                      >
                        {label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="m-3 shrink-0 rounded-2xl border border-line bg-white/70 p-3">
          <div className={`flex items-start gap-2.5 ${collapsed ? 'justify-center' : ''}`} title="Modo demostración">
            <span className="relative mt-1 flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-honey opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-honey" />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <strong className="block text-xs text-ink">Modo demostración</strong>
                <span className="text-[11px] leading-snug text-stone-500">Telemetría pendiente de conectar</span>
              </div>
            )}
          </div>
        </div>
      </aside>

      <div
        className={`min-h-screen transition-[margin] duration-300 ease-in-out max-[720px]:!ml-0 ${
          collapsed ? '!ml-[76px]' : '!ml-[264px]'
        }`}
      >
        {/* ───────── Header móvil ───────── */}
        <header className="sticky top-0 z-40 hidden h-14 items-center justify-between border-b border-stone-200/80 bg-white/90 px-4 backdrop-blur max-[720px]:flex">
          <button type="button" onClick={() => handleNavigation('Inicio')} className="flex items-center gap-2.5 active:scale-95">
            <Image src="/logo-smarthive.png" alt="Logo SmartHive" width={36} height={36} priority className="h-9 w-9 object-contain" />
            <span className="text-left leading-none">
              <span className="flex items-baseline gap-0.5">
                <span className={`${styleScript.className} text-[24px] text-honey`}>Honey</span>
                <span className="text-[16px] font-extrabold text-forest">Sight</span>
              </span>
              <small className="mt-0.5 block text-[10px] text-stone-500">Finca Santa Marta · Apiario</small>
            </span>
          </button>
          <span className="grid h-9 w-9 place-items-center rounded-full bg-mint text-xs font-extrabold text-forest">SM</span>
        </header>

        {/* ───────── Topbar (escritorio) ───────── */}
        <header className="sticky top-0 z-40 flex h-[68px] items-center justify-between gap-4 border-b border-stone-200/80 bg-white/85 px-6 backdrop-blur max-[720px]:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-mint to-[#d8eedb] text-forest ring-1 ring-line/70">
              <MapPin size={19} strokeWidth={2.2} />
            </span>
            <div className="min-w-0 leading-tight">
              <strong className="block truncate text-sm text-ink">Finca Santa Marta</strong>
              <span className="block truncate text-xs text-stone-500">San Cristóbal, Medellín · 2.500 m s. n. m.</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-[#f0d9b5] bg-[#fdf4e3] px-3 py-1.5 text-xs font-semibold text-[#8a5214] lg:inline-flex">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-honey opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-honey" />
              </span>
              Modo demostración
            </span>

            <button
              type="button"
              onClick={() => handleNavigation('Alertas')}
              aria-label={`Alertas, ${SAMPLE_ALERTS.length} activas`}
              className="group relative grid h-10 w-10 place-items-center rounded-xl border border-stone-200 bg-white text-forest transition duration-200 hover:bg-mint hover:shadow-sm active:scale-90"
            >
              <Bell size={19} className="origin-top group-hover:animate-wiggle" />
              <span className="absolute -right-1 -top-1 h-[18px] w-[18px] animate-ping rounded-full bg-danger/50" />
              <b className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-white">
                {ALERT_BADGE}
              </b>
            </button>

            <span className="h-8 w-px bg-stone-200" />

            <button
              type="button"
              onClick={() => handleNavigation('Configuración')}
              className="group flex items-center gap-3 rounded-xl py-1 pl-1 pr-2 transition duration-200 hover:bg-stone-100 active:scale-[0.98]"
            >
              <span className="grid h-10 w-10 place-items-center rounded-full bg-mint text-xs font-extrabold text-forest ring-2 ring-transparent transition group-hover:ring-line">
                SM
              </span>
              <span className="text-left leading-tight">
                <strong className="block text-sm text-ink">Administración</strong>
                <span className="block text-xs text-stone-500">Cuenta por configurar</span>
              </span>
              <ChevronDown size={16} className="text-stone-400 transition-transform duration-300 group-hover:translate-y-0.5" />
            </button>
          </div>
        </header>

        <main id="resumen" className="mx-auto w-full max-w-[1660px] px-4 py-6 sm:px-6 lg:px-8 max-[720px]:pb-24">
          {activeNav === 'Resumen' ? (
            <div className="flex flex-col gap-7">
              {/* Encabezado con panal y salud */}
              <Reveal>
                <div className="relative overflow-hidden rounded-3xl border border-[#f0e2c4] bg-gradient-to-br from-white via-[#fff8e8] to-[#fde9bf] p-6 shadow-sm sm:p-7">
                  <Honeycomb className="pointer-events-none absolute -right-8 -top-6 h-52 w-[22rem] animate-float-slow opacity-80 max-sm:opacity-40" />
                  <div className="relative flex flex-wrap items-center justify-between gap-6">
                    <div className="max-w-2xl">
                      <h1
                        className="text-[18px] font-bold tracking-wide sm:text-[20px]"
                        style={{ fontFamily: "'LemonMilk', sans-serif" }}
                      >
                        RESUMEN DEL APIARIO
                      </h1>
                      <p className="mt-1.5 text-sm text-stone-600">
                        Panel de control de <strong>Finca Santa Marta</strong>. Supervisa el estado operativo de tus{' '}
                        {totalHives} colmenas, atiende alertas a tiempo y lleva el seguimiento de tus inspecciones.
                      </p>

                      <p
                        role="note"
                        className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#f0d9b5] bg-white/70 px-3 py-1.5 text-xs text-[#8a5214]"
                      >
                        <i className="h-2 w-2 shrink-0 rounded-full bg-honey" />
                        <span>
                          <strong>Vista de demostración.</strong> Los valores son ilustrativos y aún no proceden de los sensores.
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-4 rounded-2xl border border-white/70 bg-white/70 p-4 shadow-sm backdrop-blur-sm">
                      <RingGauge value={HEALTH} color={HEALTH_COLOR} size={104} caption="Salud" />
                      <div className="max-w-[140px] text-sm leading-snug">
                        <strong className="block text-ink">Salud del apiario</strong>
                        <span className="text-xs text-stone-500">
                          {OK_CHECKS} de {TOTAL_CHECKS} lecturas dentro de su rango normal.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>

              {/* KPIs */}
              <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores principales">
                <Reveal delay={0}>
                  <KpiCard icon={Boxes} value={totalHives} label="Colmenas registradas" pill="Finca Santa Marta" progress={1} tone="blue" />
                </Reveal>
                <Reveal delay={90}>
                  <KpiCard
                    icon={Signal}
                    value={operativas}
                    total={totalHives}
                    label="Colmenas operativas"
                    pill="Operativas"
                    percent={pct(operativas)}
                    progress={operativas / totalHives}
                    tone="green"
                  />
                </Reveal>
                <Reveal delay={180}>
                  <KpiCard
                    icon={ClipboardCheck}
                    value={enRevision}
                    total={totalHives}
                    label="Requieren revisión"
                    pill="Atención"
                    percent={pct(enRevision)}
                    progress={enRevision / totalHives}
                    tone="orange"
                  />
                </Reveal>
                <Reveal delay={270}>
                  <KpiCard
                    icon={Bell}
                    value={SAMPLE_ALERTS.length}
                    label="Alertas activas"
                    pill={`${criticas} ${criticas === 1 ? 'crítica' : 'críticas'}`}
                    progress={criticas / Math.max(1, SAMPLE_ALERTS.length)}
                    tone="red"
                  />
                </Reveal>
              </section>

              {/* Variables */}
              <Reveal>
                <section id="variables" aria-label="Variables monitoreadas">
                  <SectionTitle
                    title="VARIABLES MONITOREADAS"
                    description="Elige una variable para ver qué mide, por qué importa, su curva de 24 horas y cómo está cada colmena."
                  />
                  <VariableExplorer active={activeVar} onChange={setActiveVar} />
                </section>
              </Reveal>

              {/* Colmenas */}
              <section id="colmenas" aria-label="Estado de las colmenas">
                <Reveal>
                  <SectionTitle
                    title="MIS COLMENAS"
                    description="Las cinco variables de cada colmena con su tendencia de 24 horas. En rojo, lo que está fuera de rango."
                  />
                </Reveal>
                <div className="grid gap-4 lg:grid-cols-3">
                  {HIVES.map((h, hi) => {
                    const st = HIVE_STATUS_STYLE[h.status];
                    return (
                      <Reveal key={h.code} delay={hi * 110} className="h-full">
                        <article className="group relative h-full overflow-hidden rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-line hover:shadow-xl">
                          <span className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${st.strip}`} />
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-mint text-forest transition-transform duration-500 group-hover:rotate-[30deg] group-hover:scale-110">
                                <Hexagon size={22} />
                              </span>
                              <div>
                                <strong className="block text-base font-extrabold text-ink">{h.code}</strong>
                                <span className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.pill}`}>
                                  <i className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                                  {h.status}
                                </span>
                              </div>
                            </div>
                          </div>

                          <ul className="mt-4 flex flex-col gap-1">
                            {VARIABLES.map((v) => {
                              const val = h[v.key];
                              const warn = isOut(val, v.range);
                              const Icon = v.icon;
                              return (
                                <li
                                  key={v.key}
                                  className={`flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors duration-200 ${
                                    warn ? 'bg-[#fdf1f0]' : 'hover:bg-stone-50'
                                  }`}
                                >
                                  <span
                                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-transform duration-300 hover:scale-110"
                                    style={{ backgroundColor: tint(v.color, 0.14), color: v.color }}
                                  >
                                    <Icon size={16} />
                                  </span>
                                  <span className="flex-1 text-xs font-semibold text-stone-600">{v.short}</span>
                                  <Sparkline
                                    values={HIVE_SERIES[h.code][v.key]}
                                    color={warn ? '#c85a53' : v.color}
                                    width={72}
                                    height={24}
                                    className="h-6 w-[72px]"
                                  />
                                  <strong className={`w-[74px] text-right text-sm tabular-nums ${warn ? 'text-[#a63c3c]' : 'text-ink'}`}>
                                    {fmt(val, v.decimals)}
                                    <small className="ml-0.5 text-[10px] font-semibold text-stone-500">{v.unit}</small>
                                  </strong>
                                </li>
                              );
                            })}
                          </ul>

                          <button
                            type="button"
                            onClick={() => handleNavigation('Colmenas')}
                            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-forest transition duration-200 hover:bg-mint active:scale-[0.98]"
                          >
                            Ver detalle <ArrowRight size={14} className="transition-transform duration-200 group-hover:translate-x-1" />
                          </button>
                        </article>
                      </Reveal>
                    );
                  })}
                </div>
              </section>

              {/* Gráfica + alertas */}
              <section className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]" aria-label="Tendencia y alertas">
                <Reveal className="min-w-0">
                  <div id="tendencia" className="flex flex-col gap-2">
                    <div className="rounded-2xl transition duration-300 hover:-translate-y-0.5 hover:shadow-lg">
                      <EnvironmentalChart data={DATA_BY_RANGE[range]} selectedRange={range} onRangeChange={setRange} />
                    </div>
                    <p className="px-1 text-[11px] leading-relaxed text-stone-400">
                      Temperatura y humedad promedio de las {totalHives} colmenas · Datos de ejemplo. Sonido, cámara y peso
                      se detallan en Reportes.
                    </p>
                  </div>
                </Reveal>

                <Reveal delay={120} className="min-w-0">
                  <div id="alertas" className="flex flex-col gap-2">
                    <RecentAlertsCard alerts={SAMPLE_ALERTS} onViewAll={() => handleNavigation('Alertas')} />
                    <p className="px-1 text-[11px] leading-relaxed text-stone-400">
                      Alertas de demostración. Las alarmas técnicas de EMQX se mostrarán por separado.
                    </p>
                  </div>
                </Reveal>
              </section>

              {/* Inspecciones + reportes */}
              <section className="grid gap-4 lg:grid-cols-2" aria-label="Inspecciones y reportes">
                <Reveal className="h-full">
                  <article id="inspecciones" className="h-full rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="flex items-center gap-2 font-lemon text-[15px] font-bold tracking-wide">
                        <ClipboardCheck size={18} className="text-forest" /> ÚLTIMAS INSPECCIONES
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleNavigation('Inspecciones')}
                        className="group inline-flex items-center gap-1 text-xs font-bold text-forest"
                      >
                        <span className="group-hover:underline">Ver historial</span>
                        <ArrowRight size={14} className="transition-transform duration-200 group-hover:translate-x-1" />
                      </button>
                    </div>
                    <ul className="divide-y divide-stone-100">
                      {[
                        { icon: Flower2, tone: 'bg-mint text-forest', title: 'Inspección general · SM-001', note: 'Ejemplo: colmena en buen estado.', date: '12/12/2026' },
                        { icon: ClipboardCheck, tone: 'bg-[#fdf0dc] text-[#8a5214]', title: 'Mantenimiento · SM-002', note: 'Ejemplo: revisión de sensor.', date: '10/12/2026' },
                      ].map(({ icon: Icon, tone, title, note, date }) => (
                        <li
                          key={title}
                          className="group flex items-center gap-3 rounded-xl px-2 py-3 transition duration-200 hover:translate-x-1 hover:bg-stone-50"
                        >
                          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 ${tone}`}>
                            <Icon size={22} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <strong className="block truncate text-sm text-ink">{title}</strong>
                            <span className="text-xs text-stone-500">{note}</span>
                          </div>
                          <time className="text-xs font-semibold text-stone-500">{date}</time>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-stone-400">Registros ilustrativos para mostrar la organización de esta sección.</p>
                  </article>
                </Reveal>

                <Reveal delay={120} className="h-full">
                  <article
                    id="reportes"
                    className="group relative flex h-full flex-col justify-between gap-5 overflow-hidden rounded-2xl bg-gradient-to-br from-forest via-[#25683f] to-leaf p-6 text-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                  >
                    <Honeycomb
                      palette={['#ffffff', '#f3c04a', '#9be3b4', '#ffffff']}
                      className="pointer-events-none absolute -right-10 -top-6 h-44 w-72 animate-float opacity-40 transition-opacity duration-500 group-hover:opacity-70"
                    />
                    <div className="relative">
                      <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                        <ChartColumnIncreasing size={22} />
                      </span>
                      <h2 className="mt-4 font-lemon text-[15px] font-bold tracking-wide">REPORTES Y ESTADÍSTICAS</h2>
                      <p className="mt-2 max-w-md text-sm text-white/85">
                        Consulta las tendencias de las 5 variables, compara tus colmenas y organiza el historial de lecturas.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigation('Reportes')}
                      className="relative inline-flex w-fit items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-forest transition duration-200 hover:bg-mint active:scale-95"
                    >
                      Ver reportes <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-1" />
                    </button>
                  </article>
                </Reveal>
              </section>

              <footer className="pb-2 text-center text-xs text-stone-400">
                Honey Sight - Santa Marta <span>·</span> Plataforma de monitoreo y gestión de apiarios
              </footer>
            </div>
          ) : (
            <div key={activeNav} className="animate-fade-up">
              <SectionViews
                section={activeNav as 'Colmenas' | 'Sensores' | 'Alertas' | 'Inspecciones' | 'Reportes' | 'Configuración'}
              />
            </div>
          )}
        </main>
      </div>

      {/* ───────── Navegación móvil ───────── */}
      {showMore && (
        <>
          <button
            type="button"
            aria-label="Cerrar menú"
            className="fixed inset-0 z-40 hidden cursor-default max-[720px]:block"
            onClick={() => setShowMore(false)}
          />
          <div className="fixed bottom-[76px] right-3 z-50 hidden w-52 animate-pop rounded-2xl border border-stone-200 bg-white p-2 shadow-xl [transform-origin:bottom_right] max-[720px]:block">
            {MORE_ITEMS.map(({ label, icon: Icon }) => (
              <button
                key={label}
                type="button"
                onClick={() => handleNavigation(label)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition active:scale-95 ${
                  activeNav === label ? 'bg-mint text-forest' : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                <Icon size={18} /> {label}
              </button>
            ))}
          </div>
        </>
      )}

      <nav
        className="fixed inset-x-0 bottom-0 z-50 hidden grid-cols-5 border-t border-stone-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur max-[720px]:grid"
        aria-label="Navegación móvil"
      >
        {MOBILE_NAV.map(({ label, icon: Icon, badge }) => {
          const active = label === 'Más' ? moreActive || showMore : activeNav === (label === 'Inicio' ? 'Resumen' : label);
          return (
            <button
              key={label}
              type="button"
              onClick={() => handleNavigation(label)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-semibold transition-colors active:scale-90 ${
                active ? 'text-forest' : 'text-stone-500'
              }`}
            >
              <span
                className={`relative grid h-8 w-12 place-items-center rounded-full transition-all duration-300 ${
                  active ? 'bg-mint' : ''
                }`}
              >
                <Icon size={21} className={`transition-transform duration-300 ${active ? '-translate-y-0.5 scale-110' : ''}`} />
                {badge && (
                  <b className="absolute right-1.5 top-0 grid h-4 min-w-4 animate-pulse place-items-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
                    {badge}
                  </b>
                )}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}