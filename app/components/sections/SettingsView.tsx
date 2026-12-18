'use client';

import React, { useId, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Compass,
  MapPin,
  Radio,
  RotateCcw,
  Server,
  Settings2,
  SlidersHorizontal,
  Webhook,
} from 'lucide-react';
import { ForestButton } from './ui';

type SettingsTab = 'notificaciones' | 'general' | 'umbrales' | 'servicios';

interface ApiarySettings {
  name: string;
  location: string;
  coords: string;
  season: 'flujo' | 'escasez';
  tempMin: number;
  tempMax: number;
  humMin: number;
  humMax: number;
  weightDropPerHour: number;
  swarmHzMin: number;
  swarmHzMax: number;
  trafficDropPct: number;
  telemetryIntervalSec: number;
  notificationsEnabled: boolean;
  criticalAlerts: boolean;
  warningAlerts: boolean;
  dailyDigest: boolean;
  soundAlerts: boolean;
  cameraAlerts: boolean;
  weightDropAlerts: boolean;
  alertWebhook: string;
}

const DEFAULT_SETTINGS: ApiarySettings = {
  name: 'Finca Santa Marta',
  location: 'Vereda El Patio · Corregimiento San Cristóbal, Medellín, Antioquia',
  coords: '6.2845° N, 75.6412° O · 2.500 m s. n. m.',
  season: 'flujo',
  tempMin: 33,
  tempMax: 36,
  humMin: 50,
  humMax: 70,
  weightDropPerHour: -1.5,
  swarmHzMin: 200,
  swarmHzMax: 280,
  trafficDropPct: 30,
  telemetryIntervalSec: 60,
  notificationsEnabled: true,
  criticalAlerts: true,
  warningAlerts: true,
  dailyDigest: true,
  soundAlerts: true,
  cameraAlerts: true,
  weightDropAlerts: true,
  alertWebhook: '',
};

const STORAGE_KEY = 'smarthive-settings-v1';

function readInitialSettings(): ApiarySettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<ApiarySettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const TONES = {
  blue: { grad: 'from-[#2F5F94] to-[#68A2D6]', dot: 'bg-[#2F5F94]' },
  green: { grad: 'from-[#1F4E2E] to-[#3F9462]', dot: 'bg-[#2E7D4F]' },
  orange: { grad: 'from-[#BF6C18] to-[#E7A552]', dot: 'bg-[#D9822B]' },
  red: { grad: 'from-[#963838] to-[#DB746E]', dot: 'bg-[#C85A53]' },
} as const;

type Tone = keyof typeof TONES;

function KpiRing({ pct, children }: { pct: number; children: React.ReactNode }) {
  const size = 60;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.min(100, Math.max(0, pct)) / 100);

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
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-white">{children}</div>
    </div>
  );
}

function GradientKpi({
  tone,
  icon: Icon,
  value,
  label,
  badge,
  pct,
}: {
  tone: Tone;
  icon: React.ComponentType<{ className?: string }>;
  value: string;
  label: string;
  badge: string;
  pct: number;
}) {
  const styleTone = TONES[tone];
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${styleTone.grad} px-4 py-3.5 text-white shadow-[0_8px_24px_-12px_rgba(0,0,0,.35)]`}
    >
      <div className="relative flex items-center gap-3.5">
        <KpiRing pct={pct}>
          <Icon className="h-5 w-5" />
        </KpiRing>
        <div className="min-w-0">
          <div className="truncate text-2xl font-extrabold leading-none tabular-nums">{value}</div>
          <div className="mt-1 truncate text-xs font-medium text-white/95">{label}</div>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-stone-800 shadow-sm">
            <span className={`h-2 w-2 rounded-full ${styleTone.dot}`} />
            {badge}
            <span className="font-semibold text-stone-500">{pct} %</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function makeSeededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function IsometricTerrainMap({
  apiaryName,
  location,
  coords,
}: {
  apiaryName: string;
  location: string;
  coords: string;
}) {
  const uid = useId().replace(/:/g, '');
  const safeName = apiaryName.trim() || 'Finca Santa Marta';

  const terrain = useMemo(() => {
    const rand = makeSeededRand(62845756);
    const cols = 22;
    const rows = 16;

    const gridH: number[][] = Array.from({ length: rows + 1 }, (_, r) =>
      Array.from({ length: cols + 1 }, (_, c) => {
        const u = (c / cols) * 2 - 1;
        const v = (r / rows) * 2 - 1;
        const mainPeak = Math.exp(-(u * u * 2.5 + (v + 0.12) * (v + 0.12) * 2.1)) * 52;
        const westRidge = Math.exp(-((u + 0.52) * (u + 0.52) * 4.2 + (v + 0.1) * (v + 0.1) * 3.8)) * 30;
        const eastRidge = Math.exp(-((u - 0.52) * (u - 0.52) * 4.0 + (v - 0.05) * (v - 0.05) * 3.6)) * 28;
        const spur = Math.sin(u * 4.6 + 0.4) * Math.cos(v * 3.6 - 0.2) * 9;
        const valley = Math.exp(-(u * u * 20)) * -18;
        const micro = (rand() - 0.5) * 4.5;
        return mainPeak + westRidge + eastRidge + spur + valley + micro;
      }),
    );

    const getH = (c: number, r: number) => gridH[r]?.[c] ?? 0;

    const project = (c: number, r: number) => {
      const u = c / cols;
      const v = r / rows;
      const x = 230 + (u - v) * 182;
      const y = 76 + (u + v) * 102 - getH(c, r);
      return { x, y };
    };

    const facets: { id: string; pts: string; fill: string; op: number }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p00 = project(c, r);
        const p10 = project(c + 1, r);
        const p11 = project(c + 1, r + 1);
        const p01 = project(c, r + 1);

        const slopeX = getH(c + 1, r) - getH(c, r);
        const slopeY = getH(c, r + 1) - getH(c, r);
        const sun = Math.max(0, Math.min(1, 0.54 + slopeX * 0.042 - slopeY * 0.028));
        const elev = (getH(c, r) + getH(c + 1, r + 1)) / 2;

        let fill = '#355E2E';
        if (elev > 38) {
          fill = sun > 0.62 ? '#A6C96E' : sun > 0.42 ? '#7DA54C' : '#587E37';
        } else if (elev > 22) {
          fill = sun > 0.6 ? '#83AE51' : sun > 0.4 ? '#5D8A3C' : '#3C652D';
        } else if (elev > 8) {
          fill = sun > 0.58 ? '#659243' : sun > 0.38 ? '#437032' : '#2A4F25';
        } else {
          fill = sun > 0.55 ? '#487439' : '#234423';
        }

        facets.push({
          id: `f-${r}-${c}`,
          pts: `${p00.x.toFixed(1)},${p00.y.toFixed(1)} ${p10.x.toFixed(1)},${p10.y.toFixed(1)} ${p11.x.toFixed(1)},${p11.y.toFixed(1)} ${p01.x.toFixed(1)},${p01.y.toFixed(1)}`,
          fill,
          op: Number((0.88 + sun * 0.12).toFixed(2)),
        });
      }
    }

    const leftWall: string[] = [];
    for (let r = 0; r <= rows; r++) {
      const p = project(0, r);
      leftWall.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    const leftBaseStart = project(0, rows);
    const leftBaseEnd = project(0, 0);
    const leftSlab = `${leftWall.join(' ')} ${leftBaseStart.x.toFixed(1)},${(
      leftBaseStart.y + 34
    ).toFixed(1)} ${leftBaseEnd.x.toFixed(1)},${(leftBaseEnd.y + 34).toFixed(1)}`;

    const rightWall: string[] = [];
    for (let c = 0; c <= cols; c++) {
      const p = project(c, rows);
      rightWall.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    const rightBaseStart = project(cols, rows);
    const rightBaseEnd = project(0, rows);
    const rightSlab = `${rightWall.join(' ')} ${rightBaseStart.x.toFixed(1)},${(
      rightBaseStart.y + 34
    ).toFixed(1)} ${rightBaseEnd.x.toFixed(1)},${(rightBaseEnd.y + 34).toFixed(1)}`;

    const trees: { id: string; cx: number; cy: number; r: number; fill: string; op: number }[] = [];
    const palette = ['#214122', '#2E582B', '#437032', '#608E3E', '#7DA54C'];
    for (let i = 0; i < 190; i++) {
      const c = 1.2 + rand() * (cols - 2.4);
      const r = 1.2 + rand() * (rows - 2.4);
      const ri = Math.min(rows - 1, Math.floor(r));
      const ci = Math.min(cols - 1, Math.floor(c));
      const p = project(c, r);
      const h = getH(ci, ri);
      if (h > -2 && h < 42) {
        trees.push({
          id: `t-${i}`,
          cx: Number(p.x.toFixed(1)),
          cy: Number(p.y.toFixed(1)),
          r: Number((1.8 + rand() * 3.8).toFixed(1)),
          fill: palette[Math.floor(rand() * palette.length)] ?? '#2E582B',
          op: Number((0.28 + rand() * 0.36).toFixed(2)),
        });
      }
    }

    const originPin = project(4.5, 6.2);
    const destPin = project(16.6, 8.8);
    const streamPts = [
      project(10.8, 1.5),
      project(10.2, 5.2),
      project(11.3, 9.4),
      project(10.6, 13.0),
      project(11.0, 15.8),
    ];

    const streamPath = `M${streamPts[0].x.toFixed(1)},${streamPts[0].y.toFixed(1)} C${streamPts[1].x.toFixed(1)},${streamPts[1].y.toFixed(1)} ${streamPts[2].x.toFixed(1)},${streamPts[2].y.toFixed(1)} ${streamPts[3].x.toFixed(1)},${streamPts[3].y.toFixed(1)} L${streamPts[4].x.toFixed(1)},${streamPts[4].y.toFixed(1)}`;

    const trailMid1 = project(7.5, 9.5);
    const trailMid2 = project(11.4, 11.2);
    const trailMid3 = project(14.5, 9.8);
    const trailPath = `M${originPin.x.toFixed(1)},${originPin.y.toFixed(1)} C${trailMid1.x.toFixed(1)},${trailMid1.y.toFixed(1)} ${trailMid2.x.toFixed(1)},${trailMid2.y.toFixed(1)} ${trailMid3.x.toFixed(1)},${trailMid3.y.toFixed(1)} L${destPin.x.toFixed(1)},${destPin.y.toFixed(1)}`;

    return { facets, trees, leftSlab, rightSlab, originPin, destPin, streamPath, trailPath };
  }, []);

  const labelBoxWidth = (text: string) => Math.max(82, text.length * 6.1 + 20);

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-b from-stone-100/95 via-stone-200/75 to-stone-300/65 p-3 shadow-sm ring-1 ring-stone-300/70">
      <style>{`
        @keyframes sh-trail-flow {
          to { stroke-dashoffset: -18; }
        }
        @keyframes sh-cloud-drift {
          0%, 100% { transform: translateX(0px); }
          50% { transform: translateX(10px); }
        }
        @keyframes sh-pin-pulse {
          0% { transform: scale(0.8); opacity: 0.7; }
          100% { transform: scale(2.1); opacity: 0; }
        }
        @keyframes sh-stream-shimmer {
          to { stroke-dashoffset: -24; }
        }
        .sh-trail { animation: sh-trail-flow 1.8s linear infinite; }
        .sh-cloud { animation: sh-cloud-drift 7s ease-in-out infinite; }
        .sh-cloud-slow { animation: sh-cloud-drift 9.5s ease-in-out infinite reverse; }
        .sh-pulse { transform-box: fill-box; transform-origin: center; animation: sh-pin-pulse 2.2s ease-out infinite; }
        .sh-stream { animation: sh-stream-shimmer 2.8s linear infinite; }
      `}</style>

      <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">
            Relieve del apiario
          </div>
          <div className="flex items-center gap-1 truncate text-xs font-bold text-[#1A261E]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1F4E2E]" />
            <span className="truncate">{safeName}</span>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-[#1F4E2E] ring-1 ring-stone-300/70">
          <Compass className="h-3 w-3" /> 2.500 m
        </span>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        <svg
          viewBox="0 0 460 330"
          className="h-full w-full select-none rounded-2xl"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`Relieve isométrico realista de ${safeName}`}
        >
          <defs>
            <radialGradient id={`${uid}-backdrop`} cx="50%" cy="50%" r="62%">
              <stop offset="0%" stopColor="#F5F5F4" stopOpacity="0.95" />
              <stop offset="70%" stopColor="#E7E5E4" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#D6D3D1" stopOpacity="0.35" />
            </radialGradient>
            <linearGradient id={`${uid}-slab-l`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#A8A29E" />
              <stop offset="55%" stopColor="#78716C" />
              <stop offset="100%" stopColor="#57534E" />
            </linearGradient>
            <linearGradient id={`${uid}-slab-r`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8C857F" />
              <stop offset="60%" stopColor="#655F59" />
              <stop offset="100%" stopColor="#44403C" />
            </linearGradient>
            <radialGradient id={`${uid}-cloud`} cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="62%" stopColor="#F5F5F4" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
            <filter id={`${uid}-shadow`} x="-10%" y="-10%" width="120%" height="125%">
              <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#57534E" floodOpacity="0.28" />
            </filter>
          </defs>

          <rect width="460" height="330" fill={`url(#${uid}-backdrop)`} />

          <g filter={`url(#${uid}-shadow)`}>
            <polygon points={terrain.leftSlab} fill={`url(#${uid}-slab-l)`} />
            <polygon points={terrain.rightSlab} fill={`url(#${uid}-slab-r)`} />

            {terrain.facets.map((f) => (
              <polygon key={f.id} points={f.pts} fill={f.fill} opacity={f.op} stroke={f.fill} strokeWidth="0.35" />
            ))}

            {terrain.trees.map((t) => (
              <circle key={t.id} cx={t.cx} cy={t.cy} r={t.r} fill={t.fill} opacity={t.op} />
            ))}

            <path
              d={terrain.streamPath}
              fill="none"
              stroke="#1E4B49"
              strokeOpacity="0.45"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d={terrain.streamPath}
              fill="none"
              stroke="#67B7B2"
              strokeOpacity="0.88"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d={terrain.streamPath}
              fill="none"
              stroke="#E6F8F6"
              strokeOpacity="0.7"
              strokeWidth="1.2"
              strokeDasharray="6 6"
              strokeLinecap="round"
              className="sh-stream"
            />
          </g>

          <g className="sh-cloud" opacity="0.9">
            <ellipse cx="322" cy="54" rx="48" ry="13" fill={`url(#${uid}-cloud)`} />
            <ellipse cx="296" cy="61" rx="30" ry="9" fill={`url(#${uid}-cloud)`} />
          </g>
          <g className="sh-cloud-slow" opacity="0.65">
            <ellipse cx="148" cy="72" rx="38" ry="10" fill={`url(#${uid}-cloud)`} />
          </g>

          <path
            d={terrain.trailPath}
            fill="none"
            stroke="#1A261E"
            strokeOpacity="0.3"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d={terrain.trailPath}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeDasharray="4.5 4.5"
            strokeLinecap="round"
            className="sh-trail"
          />

          <g transform={`translate(${terrain.originPin.x.toFixed(1)}, ${terrain.originPin.y.toFixed(1)})`}>
            <circle cx="0" cy="0" r="6" fill="#C85A53" className="sh-pulse" />
            <path d="M0,0 L-6,-15 A7,7 0 1,1 6,-15 Z" fill="#C85A53" stroke="#FFFFFF" strokeWidth="1.4" />
            <circle cx="0" cy="-15" r="2.5" fill="#FFFFFF" />
            <rect
              x="10"
              y="-31"
              width={labelBoxWidth('San Cristóbal')}
              height="19"
              rx="9.5"
              fill="#FFFFFF"
              fillOpacity="0.95"
              stroke="#D6D3D1"
              strokeWidth="1"
            />
            <text x="19" y="-18" fill="#1A261E" fontSize="10" fontWeight="700">
              San Cristóbal
            </text>
          </g>

          <g transform={`translate(${terrain.destPin.x.toFixed(1)}, ${terrain.destPin.y.toFixed(1)})`}>
            <circle cx="0" cy="0" r="6" fill="#2E7D4F" className="sh-pulse" />
            <path d="M0,0 L-6,-15 A7,7 0 1,1 6,-15 Z" fill="#2E7D4F" stroke="#FFFFFF" strokeWidth="1.4" />
            <circle cx="0" cy="-15" r="2.5" fill="#FFFFFF" />
            <rect
              x={-(labelBoxWidth(safeName) + 10)}
              y="-32"
              width={labelBoxWidth(safeName)}
              height="19"
              rx="9.5"
              fill="#FFFFFF"
              fillOpacity="0.96"
              stroke="#9FC6B0"
              strokeWidth="1"
            />
            <text
              x={-(labelBoxWidth(safeName) + 1)}
              y="-19"
              fill="#1A261E"
              fontSize="10"
              fontWeight="700"
            >
              {safeName}
            </text>
          </g>

          <g transform="translate(402, 294)" opacity="0.72">
            <ellipse cx="0" cy="0" rx="22" ry="8" fill="none" stroke="#57534E" strokeWidth="1.1" />
            <line x1="-18" y1="0" x2="18" y2="0" stroke="#57534E" strokeWidth="1" />
            <line x1="0" y1="-7" x2="0" y2="7" stroke="#57534E" strokeWidth="1" />
            <text x="-3.2" y="-10" fill="#44403C" fontSize="8" fontWeight="700">
              N
            </text>
          </g>
        </svg>
      </div>

      <div className="mt-1 space-y-0.5 rounded-2xl bg-white/80 px-3 py-2 text-[11px] ring-1 ring-stone-200/80">
        <div className="truncate font-medium text-stone-600">{location}</div>
        <div className="flex items-center justify-between gap-2 tabular-nums">
          <span className="font-bold text-[#1A261E]">{coords}</span>
          <span className="font-semibold text-[#2E7D4F]">~750 hPa</span>
        </div>
      </div>
    </div>
  );
}

const SECTIONS: {
  id: SettingsTab;
  title: string;
  subtitle: string;
  chip: string;
  badgeText: (s: ApiarySettings) => string;
  badgeTone: 'ok' | 'warn';
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'notificaciones',
    title: 'Notificaciones',
    subtitle: 'Avisos, FFT y webhooks',
    chip: 'bg-[#FCEBD6] text-[#B86E14]',
    badgeText: (s) => (s.notificationsEnabled ? 'Activas' : 'Pausadas'),
    badgeTone: 'ok',
    icon: BellRing,
  },
  {
    id: 'general',
    title: 'Apiario',
    subtitle: 'Finca, GPS y temporada',
    chip: 'bg-[#E3F3EA] text-[#2E7D4F]',
    badgeText: (s) => (s.season === 'flujo' ? 'Flujo' : 'Escasez'),
    badgeTone: 'ok',
    icon: Settings2,
  },
  {
    id: 'umbrales',
    title: 'Umbrales',
    subtitle: 'Rangos de alerta',
    chip: 'bg-[#FBE7E7] text-[#C85A53]',
    badgeText: (s) => `${s.tempMin}–${s.tempMax} °C`,
    badgeTone: 'warn',
    icon: SlidersHorizontal,
  },
  {
    id: 'servicios',
    title: 'Servicios',
    subtitle: 'MQTT, BD e imagen',
    chip: 'bg-[#E6F0FA] text-[#3B76B8]',
    badgeText: () => '1/3 listo',
    badgeTone: 'warn',
    icon: Server,
  },
];

const SERVICES = [
  {
    name: 'EMQX Broker',
    detail: 'Telemetría MQTT · puertos 1883 / 8084',
    value: 'Pendiente',
    ok: false,
    icon: Radio,
  },
  {
    name: 'PostgreSQL',
    detail: 'Histórico de lecturas y eventos',
    value: 'Pendiente',
    ok: false,
    icon: Server,
  },
  {
    name: 'Almacenamiento de imagen',
    detail: 'Capturas de cámara IA y piquera',
    value: 'Listo',
    ok: true,
    icon: Bell,
  },
];

function CheckRow({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center justify-between gap-3 py-2.5 text-left transition ${
        disabled ? 'cursor-not-allowed opacity-50' : 'hover:text-[#1A261E]'
      }`}
    >
      <span className="text-xs font-medium text-stone-700">{label}</span>
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
          checked ? 'border-[#1F4E2E] bg-[#1F4E2E] text-white' : 'border-stone-300 bg-white text-transparent'
        }`}
      >
        <Check className="h-3.5 w-3.5 stroke-[3]" />
      </span>
    </button>
  );
}

export function SettingsView() {
  const [settings, setSettings] = useState<ApiarySettings>(readInitialSettings);
  const [tab, setTab] = useState<SettingsTab>('notificaciones');
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const updateField = <K extends keyof ApiarySettings>(key: K, value: ApiarySettings[K]) => {
    setSavedAt(null);
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
    setSavedAt(new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }));
  };

  const handleReset = () => {
    setSettings(DEFAULT_SETTINGS);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setSavedAt(null);
  };

  const activeAlertsCount = [
    settings.criticalAlerts,
    settings.warningAlerts,
    settings.dailyDigest,
    settings.weightDropAlerts,
    settings.soundAlerts,
    settings.cameraAlerts,
  ].filter(Boolean).length;

  const activeSection = SECTIONS.find((s) => s.id === tab) ?? SECTIONS[0];
  const ActiveIcon = activeSection.icon;
  const isApiaryTab = tab === 'general';

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            className="text-[18px] font-bold tracking-wide text-[#1A261E] sm:text-[20px]"
            style={{ fontFamily: "'LemonMilk', sans-serif" }}
          >
            Configuración
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Parámetros de {settings.name}, umbrales y avisos · {settings.coords}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-stone-600 transition hover:border-[#1F4E2E]/40 hover:text-[#1A261E]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restaurar
          </button>
          <span className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-stone-600">
            <span className="h-2 w-2 rounded-full bg-[#2E7D4F]" />
            {savedAt ? `Guardado ${savedAt}` : 'Perfil local activo'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <GradientKpi
          tone="blue"
          icon={BellRing}
          value={`${activeAlertsCount}/6`}
          label="Reglas de aviso activas"
          badge="Canales"
          pct={Math.round((activeAlertsCount / 6) * 100)}
        />
        <GradientKpi
          tone="green"
          icon={Settings2}
          value={`${settings.tempMin}–${settings.tempMax}°`}
          label="Rango de cría objetivo"
          badge={settings.season === 'flujo' ? 'Flujo' : 'Escasez'}
          pct={100}
        />
        <GradientKpi
          tone="orange"
          icon={SlidersHorizontal}
          value={`${settings.telemetryIntervalSec}s`}
          label="Frecuencia MQTT"
          badge="Muestreo"
          pct={80}
        />
        <GradientKpi
          tone="red"
          icon={Server}
          value="1 / 3"
          label="Servicios conectados"
          badge="Infra"
          pct={33}
        />
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#1A261E]">Secciones de ajuste</h2>
          <span className="text-[11px] text-stone-500">Toca una para editar</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const selected = tab === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setTab(sec.id)}
                className={`group flex min-w-0 items-center justify-between gap-2.5 rounded-2xl border bg-white px-3.5 py-2.5 text-left transition ${
                  selected
                    ? 'border-[#1F4E2E] ring-1 ring-[#1F4E2E]/30'
                    : 'border-stone-200/80 hover:border-stone-300 hover:bg-[#FAF9F5]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${sec.chip}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[#1A261E]">{sec.title}</div>
                    <div className="truncate text-[10px] text-stone-500">{sec.subtitle}</div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    sec.badgeTone === 'ok' ? 'bg-[#E3F3EA] text-[#2E7D4F]' : 'bg-[#FBE7E7] text-[#C85A53]'
                  }`}
                >
                  {sec.badgeText(settings)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className={`grid grid-cols-1 items-stretch gap-4 ${isApiaryTab ? 'xl:grid-cols-12' : ''}`}>
        <form
          onSubmit={handleSave}
          className={`flex flex-col overflow-hidden rounded-3xl border border-stone-100 bg-white shadow-sm ${
            isApiaryTab ? 'xl:col-span-8' : ''
          }`}
        >
          <header className="flex flex-col gap-2 border-b border-stone-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3EC] text-[#1F4E2E]">
                <ActiveIcon className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#1A261E]">{activeSection.title}</h2>
                <p className="text-[11px] text-stone-500">{activeSection.subtitle}</p>
              </div>
            </div>

            {tab === 'notificaciones' && (
              <label className="flex cursor-pointer items-center gap-2.5">
                <span className="text-[11px] font-semibold text-stone-600">
                  {settings.notificationsEnabled ? 'Notificaciones activas' : 'Pausadas'}
                </span>
                <input
                  type="checkbox"
                  checked={settings.notificationsEnabled}
                  onChange={(e) => updateField('notificationsEnabled', e.target.checked)}
                  className="sr-only"
                />
                <span
                  className={`relative h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${
                    settings.notificationsEnabled ? 'bg-[#1F4E2E]' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                      settings.notificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </label>
            )}
          </header>

          <div className="flex flex-1 flex-col justify-between p-5">
            {tab === 'notificaciones' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-2xl border border-stone-100 bg-[#FAF9F5]/70 px-4 py-2">
                    <h3 className="border-b border-stone-100 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-400">
                      Plataforma SmartHive
                    </h3>
                    <div className="divide-y divide-stone-100">
                      <CheckRow
                        label="Alertas críticas inmediatas"
                        checked={settings.criticalAlerts}
                        disabled={!settings.notificationsEnabled}
                        onChange={(v) => updateField('criticalAlerts', v)}
                      />
                      <CheckRow
                        label="Advertencias de rango (temperatura y humedad)"
                        checked={settings.warningAlerts}
                        disabled={!settings.notificationsEnabled}
                        onChange={(v) => updateField('warningAlerts', v)}
                      />
                      <CheckRow
                        label="Resumen diario del apiario"
                        checked={settings.dailyDigest}
                        disabled={!settings.notificationsEnabled}
                        onChange={(v) => updateField('dailyDigest', v)}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-stone-100 bg-[#FAF9F5]/70 px-4 py-2">
                    <h3 className="border-b border-stone-100 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-400">
                      Eventos de sensores
                    </h3>
                    <div className="divide-y divide-stone-100">
                      <CheckRow
                        label="Caída súbita de peso / posible enjambrazón"
                        checked={settings.weightDropAlerts}
                        disabled={!settings.notificationsEnabled}
                        onChange={(v) => updateField('weightDropAlerts', v)}
                      />
                      <CheckRow
                        label="Anomalías acústicas (FFT / banda de estrés)"
                        checked={settings.soundAlerts}
                        disabled={!settings.notificationsEnabled}
                        onChange={(v) => updateField('soundAlerts', v)}
                      />
                      <CheckRow
                        label="Detecciones de cámara IA (tráfico y Varroa)"
                        checked={settings.cameraAlerts}
                        disabled={!settings.notificationsEnabled}
                        onChange={(v) => updateField('cameraAlerts', v)}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <label className="space-y-1 font-semibold text-stone-700">
                    <span>Intervalo de muestreo MQTT</span>
                    <select
                      value={settings.telemetryIntervalSec}
                      onChange={(e) => updateField('telemetryIntervalSec', Number(e.target.value))}
                      className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal tabular-nums text-[#1A261E] focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                    >
                      <option value={15}>Cada 15 s (diagnóstico)</option>
                      <option value={60}>Cada 60 s (estándar)</option>
                      <option value={300}>Cada 5 min (ahorro)</option>
                      <option value={900}>Cada 15 min (bajo consumo)</option>
                    </select>
                  </label>

                  <label className="space-y-1 font-semibold text-stone-700">
                    <span className="inline-flex items-center gap-1.5">
                      <Webhook className="h-3.5 w-3.5 text-stone-400" />
                      Webhook de alarmas (opcional)
                    </span>
                    <input
                      type="url"
                      placeholder="https://hooks.tu-dominio.com/smarthive"
                      value={settings.alertWebhook}
                      onChange={(e) => updateField('alertWebhook', e.target.value)}
                      className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal text-[#1A261E] focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            )}

            {tab === 'general' && (
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <label className="space-y-1 font-semibold text-stone-700">
                  <span>Nombre del apiario</span>
                  <input
                    value={settings.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal text-[#1A261E] focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="space-y-1 font-semibold text-stone-700">
                  <span>Temporada apícola</span>
                  <select
                    value={settings.season}
                    onChange={(e) => updateField('season', e.target.value as 'flujo' | 'escasez')}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal text-[#1A261E] focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  >
                    <option value="flujo">Flujo de néctar</option>
                    <option value="escasez">Época de escasez</option>
                  </select>
                </label>
                <label className="space-y-1 font-semibold text-stone-700 sm:col-span-2">
                  <span>Coordenadas y altitud</span>
                  <input
                    value={settings.coords}
                    onChange={(e) => updateField('coords', e.target.value)}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal tabular-nums text-[#1A261E] focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="space-y-1 font-semibold text-stone-700 sm:col-span-2">
                  <span>Ubicación rural</span>
                  <input
                    value={settings.location}
                    onChange={(e) => updateField('location', e.target.value)}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal text-[#1A261E] focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
              </div>
            )}

            {tab === 'umbrales' && (
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <label className="space-y-1 font-semibold text-stone-700">
                  <span>Temp. mín. (°C)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={settings.tempMin}
                    onChange={(e) => updateField('tempMin', Number(e.target.value))}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal tabular-nums focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="space-y-1 font-semibold text-stone-700">
                  <span>Temp. máx. (°C)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={settings.tempMax}
                    onChange={(e) => updateField('tempMax', Number(e.target.value))}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal tabular-nums focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="space-y-1 font-semibold text-stone-700">
                  <span>Humedad mín. (%)</span>
                  <input
                    type="number"
                    value={settings.humMin}
                    onChange={(e) => updateField('humMin', Number(e.target.value))}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal tabular-nums focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="space-y-1 font-semibold text-stone-700">
                  <span>Humedad máx. (%)</span>
                  <input
                    type="number"
                    value={settings.humMax}
                    onChange={(e) => updateField('humMax', Number(e.target.value))}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal tabular-nums focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="space-y-1 font-semibold text-stone-700">
                  <span>Caída peso (kg/h)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={settings.weightDropPerHour}
                    onChange={(e) => updateField('weightDropPerHour', Number(e.target.value))}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal tabular-nums focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="space-y-1 font-semibold text-stone-700">
                  <span>Caída tráfico (%)</span>
                  <input
                    type="number"
                    step="5"
                    min="10"
                    max="90"
                    value={settings.trafficDropPct}
                    onChange={(e) => updateField('trafficDropPct', Number(e.target.value))}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal tabular-nums focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="space-y-1 font-semibold text-stone-700">
                  <span>Enjambre mín. (Hz)</span>
                  <input
                    type="number"
                    step="10"
                    value={settings.swarmHzMin}
                    onChange={(e) => updateField('swarmHzMin', Number(e.target.value))}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal tabular-nums focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
                <label className="space-y-1 font-semibold text-stone-700">
                  <span>Enjambre máx. (Hz)</span>
                  <input
                    type="number"
                    step="10"
                    value={settings.swarmHzMax}
                    onChange={(e) => updateField('swarmHzMax', Number(e.target.value))}
                    className="h-9 w-full rounded-xl border border-stone-200 bg-[#FAF9F5] px-3 font-normal tabular-nums focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
                  />
                </label>
              </div>
            )}

            {tab === 'servicios' && (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {SERVICES.map(({ name, detail, value, ok, icon: Icon }) => (
                  <div
                    key={name}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-stone-100 bg-[#FAF9F5]/80 p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1F4E2E] ring-1 ring-stone-200/70">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate text-xs font-bold text-[#1A261E]">{name}</strong>
                        <span className="block truncate text-[11px] text-stone-500">{detail}</span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        ok ? 'bg-[#E3F3EA] text-[#2E7D4F]' : 'bg-[#FCEBD6] text-[#B86E14]'
                      }`}
                    >
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex flex-col gap-3 border-t border-stone-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-stone-500">
                {savedAt ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#2E7D4F]">
                    <CheckCircle2 className="h-4 w-4" />
                    Cambios guardados a las {savedAt}
                  </span>
                ) : (
                  <>
                    Presión atmosférica base:{' '}
                    <strong className="tabular-nums text-[#1A261E]">~750 hPa</strong>
                  </>
                )}
              </span>

              <ForestButton type="submit">Guardar cambios</ForestButton>
            </div>
          </div>
        </form>

        {isApiaryTab && (
          <div className="min-h-0 xl:col-span-4">
            <IsometricTerrainMap
              apiaryName={settings.name}
              location={settings.location}
              coords={settings.coords}
            />
          </div>
        )}
      </div>
    </div>
  );
}