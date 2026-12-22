'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Battery,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  SlidersHorizontal,
  Thermometer,
  Volume2,
  Weight,
  X,
} from 'lucide-react';

// Imagen PNG sin fondo de la abeja (colócala en /public).
const BEE_SRC = '/abeja.png';
const BEE_ROTATION_DEG = 12; // giro en grados (positivo = hacia la derecha)
const BEE_SIZE_PCT = 64; // tamaño en % del círculo completo. Máximo seguro ≈ 66; más que eso toca el anillo

type HiveStatus = 'Óptima' | 'Advertencia' | 'Crítica';
type Sound = 'Heterogéneo' | 'Monótono (200-280 Hz)' | 'Ruidoso (>600 Hz)';

// Modelo estándar Langstroth: 1 caja = cámara de cría; 2 cajas = cámara de cría + alza melaria/miel.
type HiveConfiguration = '1_caja_cria' | '2_cajas_cria_miel';

const HIVE_CONFIG_OPTIONS: {
  value: HiveConfiguration;
  label: string;
  spec: string;
}[] = [
  {
    value: '2_cajas_cria_miel',
    label: '2 cajas (cría + miel)',
    spec: 'Langstroth · cría y alza de miel',
  },
  {
    value: '1_caja_cria',
    label: '1 caja (solo cría)',
    spec: 'Langstroth · cámara de cría',
  },
];

const HIVE_CONFIG_LABEL: Record<HiveConfiguration, string> = {
  '2_cajas_cria_miel': '2 cajas (cría + miel)',
  '1_caja_cria': '1 caja (solo cría)',
};

function formatHiveType(config: HiveConfiguration, hardwareNote: string) {
  return `${HIVE_CONFIG_LABEL[config]} · Langstroth (${hardwareNote})`;
}

interface PilotHive {
  code: string;
  name: string;
  configuration: HiveConfiguration;
  type: string;
  last: string;
  temp: number;
  hum: number;
  weight: number;
  weightDeltaHr: number;
  soundHz: number;
  soundPattern: Sound;
  aiBehavior: string;
  aiConfidence: number;
  aiVarroaDetected: boolean;
  aiTrafficPerMin: number;
  aiImageUrl: string;
  batteryPct: number;
  volt: number;
  rssi: string;
  installed: string;
}

// Cuando tengas el stream real, pon aquí la URL (MJPEG, o cambia <img> por <video> para HLS)
const BASE = { aiImageUrl: '/colmena.png', installed: '14 Oct 2026' };

const PILOT_HIVES: PilotHive[] = [
  {
    ...BASE,
    code: 'SM-001',
    name: 'Colmena Piloto Norte',
    configuration: '2_cajas_cria_miel',
    type: formatHiveType('2_cajas_cria_miel', 'sensor v2 y cámara'),
    last: 'Hace 1 min',
    temp: 34.8,
    hum: 61,
    weight: 34.2,
    weightDeltaHr: 0.12,
    soundHz: 340,
    soundPattern: 'Heterogéneo',
    aiBehavior: 'Pecoreo estable, ingreso normal de polen',
    aiConfidence: 96,
    aiVarroaDetected: false,
    aiTrafficPerMin: 48,
    batteryPct: 92,
    volt: 4.12,
    rssi: '-62 dBm',
  },
  {
    ...BASE,
    code: 'SM-002',
    name: 'Colmena Piloto Centro',
    configuration: '2_cajas_cria_miel',
    type: formatHiveType('2_cajas_cria_miel', 'sensor v2 y cámara'),
    last: 'Hace 2 min',
    temp: 36.7,
    hum: 74,
    weight: 28.5,
    weightDeltaHr: -0.25,
    soundHz: 245,
    soundPattern: 'Monótono (200-280 Hz)',
    aiBehavior: 'Abaniqueo intenso en piquera (estrés térmico)',
    aiConfidence: 89,
    aiVarroaDetected: false,
    aiTrafficPerMin: 31,
    batteryPct: 78,
    volt: 3.94,
    rssi: '-71 dBm',
  },
  {
    ...BASE,
    code: 'SM-003',
    name: 'Colmena Piloto Sur',
    configuration: '1_caja_cria',
    type: formatHiveType('1_caja_cria', 'sensor v2 y cámara'),
    last: 'Hace 30 seg',
    temp: 29.4,
    hum: 84,
    weight: 14.1,
    weightDeltaHr: -1.8,
    soundHz: 220,
    soundPattern: 'Monótono (200-280 Hz)',
    aiBehavior: 'Caída brusca de vuelos y posible presencia de Varroa',
    aiConfidence: 93,
    aiVarroaDetected: true,
    aiTrafficPerMin: 7,
    batteryPct: 34,
    volt: 3.61,
    rssi: '-79 dBm',
  },
];

const PRESETS: Record<HiveStatus, Partial<PilotHive>> = {
  Óptima: {
    temp: 34.7,
    hum: 60,
    weight: 33.8,
    weightDeltaHr: 0.15,
    soundHz: 330,
    soundPattern: 'Heterogéneo',
    aiBehavior: 'Pecoreo estable, ingreso normal de polen',
    aiVarroaDetected: false,
    aiTrafficPerMin: 46,
  },
  Advertencia: {
    temp: 36.8,
    hum: 73,
    weight: 27.9,
    weightDeltaHr: -0.3,
    soundHz: 250,
    soundPattern: 'Monótono (200-280 Hz)',
    aiBehavior: 'Abaniqueo en piquera (estrés térmico leve)',
    aiVarroaDetected: false,
    aiTrafficPerMin: 28,
  },
  Crítica: {
    temp: 28.9,
    hum: 86,
    weight: 13.8,
    weightDeltaHr: -1.9,
    soundHz: 218,
    soundPattern: 'Monótono (200-280 Hz)',
    aiBehavior: 'Caída brusca de vuelos y posible Varroa detectada',
    aiVarroaDetected: true,
    aiTrafficPerMin: 6,
  },
};

// "bg" es el color sólido de las tarjetas pequeñas; "detailBg" aplica transparencia solo a la tarjeta grande.
const TONE: Record<
  HiveStatus,
  { dot: string; soft: string; text: string; bar: string; bg: string; detailBg: string }
> = {
  Óptima: {
    dot: 'bg-[#2E7D4F]',
    soft: 'bg-[#E8F3EC]',
    text: 'text-[#1F5E38]',
    bar: 'bg-[#2E7D4F]',
    bg: 'bg-gradient-to-br from-[#14452A] via-[#2E7D4F] to-[#4FA36F]',
    detailBg: 'bg-gradient-to-br from-[#14452A]/80 via-[#2E7D4F]/75 to-[#4FA36F]/70',
  },
  Advertencia: {
    dot: 'bg-[#D9822B]',
    soft: 'bg-[#FDF1E1]',
    text: 'text-[#8A500F]',
    bar: 'bg-[#D9822B]',
    bg: 'bg-gradient-to-br from-[#8A4A0C] via-[#D9822B] to-[#EFA85A]',
    detailBg: 'bg-gradient-to-br from-[#8A4A0C]/80 via-[#D9822B]/75 to-[#EFA85A]/70',
  },
  Crítica: {
    dot: 'bg-[#C0453E]',
    soft: 'bg-[#FBEAE8]',
    text: 'text-[#A3342F]',
    bar: 'bg-[#C0453E]',
    bg: 'bg-gradient-to-br from-[#6E1C18] via-[#C0453E] to-[#E0746D]',
    detailBg: 'bg-gradient-to-br from-[#6E1C18]/80 via-[#C0453E]/75 to-[#E0746D]/70',
  },
};

const num = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 2 });
const grade = (critical: boolean, warning: boolean): HiveStatus =>
  critical ? 'Crítica' : warning ? 'Advertencia' : 'Óptima';

function evaluateHive(h: PilotHive): HiveStatus {
  const critical =
    h.temp < 30 ||
    h.temp > 38 ||
    h.hum > 80 ||
    h.weightDeltaHr <= -1.5 ||
    h.weight < 15 ||
    h.aiVarroaDetected;
  const warning =
    h.temp < 33 ||
    h.temp > 36 ||
    h.hum > 70 ||
    h.hum < 50 ||
    h.soundPattern !== 'Heterogéneo' ||
    h.aiTrafficPerMin < 15;
  return grade(critical, warning);
}

// El estado por indicador solo se usa para calcular el puntaje; no se pinta en cada tarjeta.
function readings(h: PilotHive) {
  return [
    {
      icon: Thermometer,
      label: 'Temperatura',
      hint: 'Óptimo 33 a 36 °C',
      value: `${num(h.temp)} °C`,
      st: grade(h.temp < 30 || h.temp > 38, h.temp < 33 || h.temp > 36),
    },
    {
      icon: Droplets,
      label: 'Humedad',
      hint: 'Óptimo 50 a 70 %',
      value: `${h.hum} %`,
      st: grade(h.hum > 80 || h.hum < 45, h.hum > 70 || h.hum < 50),
    },
    {
      icon: Weight,
      label: 'Peso',
      hint: `Variación ${h.weightDeltaHr > 0 ? '+' : ''}${num(h.weightDeltaHr)} kg/h`,
      value: `${num(h.weight)} kg`,
      st: grade(h.weightDeltaHr <= -1.5 || h.weight < 15, h.weightDeltaHr < -0.2),
    },
    {
      icon: Volume2,
      label: 'Sonido',
      hint: h.soundPattern,
      value: `${h.soundHz} Hz`,
      st: grade(false, h.soundPattern !== 'Heterogéneo'),
    },
    {
      icon: Camera,
      label: 'Vuelos en piquera',
      hint: h.aiVarroaDetected ? 'Posible Varroa' : 'Sin Varroa detectada',
      value: `${h.aiTrafficPerMin}/min`,
      st: grade(h.aiVarroaDetected || h.aiTrafficPerMin < 15, h.aiTrafficPerMin < 32),
    },
  ];
}

function verdictCopy(level: HiveStatus): [string, string] {
  if (level === 'Óptima') {
    return ['Todos los indicadores en rango', ''];
  }
  if (level === 'Crítica') {
    return ['Indicadores fuera de rango (crítico)', ''];
  }
  return ['Indicadores fuera de rango (advertencia)', ''];
}

function healthScore(h: PilotHive) {
  const rs = readings(h);
  return Math.round(
    (rs.reduce((a, r) => a + (r.st === 'Óptima' ? 1 : r.st === 'Advertencia' ? 0.5 : 0), 0) / rs.length) * 100
  );
}

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function ForestButton({
  className = '',
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#1F4E2E] font-semibold text-white transition hover:bg-[#173d24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F4E2E] ${className}`}
    />
  );
}

const card = 'rounded-2xl border border-[#E4E6DF] bg-white';
const glass =
  'rounded-2xl border border-white/20 bg-white/12 p-4 text-white shadow-[0_8px_24px_-12px_rgba(0,0,0,0.35)] backdrop-blur-md';
const field =
  'h-11 w-full rounded-xl border border-[#E4E6DF] bg-white px-3 focus:border-[#1F4E2E] focus:outline-none';
const levels: HiveStatus[] = ['Óptima', 'Advertencia', 'Crítica'];

/**
- Sonido de la colmena. Mientras no haya audio real del micrófono, se sintetiza un zumbido
- con la frecuencia medida (soundHz). Para audio real, reemplaza esto por un <audio src="..."> o un stream WebSocket.
 */
function useHiveSound(hz: number, on: boolean) {
  const osc = useRef<OscillatorNode | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!on) return;
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = hz;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    o.connect(lp).connect(g).connect(ctx.destination);
    o.start();
    osc.current = o;
    ctxRef.current = ctx;
    return () => {
      o.stop();
      ctx.close();
      osc.current = null;
      ctxRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  useEffect(() => {
    if (osc.current && ctxRef.current) {
      osc.current.frequency.setTargetAtTime(hz, ctxRef.current.currentTime, 0.1);
    }
  }, [hz]);
}

function HealthRing({ score }: { score: number }) {
  const r = 92;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 220 220" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
      <circle cx="110" cy="110" r={r} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="12" />
      <circle
        cx="110"
        cy="110"
        r={r}
        fill="none"
        stroke="white"
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={`${(c * score) / 100} ${c}`}
        style={{ transition: 'stroke-dasharray .6s ease' }}
      />
    </svg>
  );
}

/* ───────────── Formulario para registrar colmena ───────────── */

function AddHiveForm({
  existing,
  onAdd,
  onClose,
}: {
  existing: string[];
  onAdd: (h: PilotHive) => void;
  onClose: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [configuration, setConfiguration] = useState<HiveConfiguration>('2_cajas_cria_miel');
  const [date, setDate] = useState(today);
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (existing.includes(c)) {
      setError(`Ya existe una colmena con el código ${c}.`);
      return;
    }
    onAdd({
      ...BASE,
      ...(PRESETS.Óptima as PilotHive),
      code: c,
      name: name.trim() || `Colmena ${c}`,
      configuration,
      type: formatHiveType(configuration, 'sensor v2 y cámara'),
      installed: formatDate(date),
      last: 'Recién registrada',
      aiConfidence: 90,
      batteryPct: 100,
      volt: 4.2,
      rssi: '-65 dBm',
    });
  };

  return (
    <form onSubmit={submit} className={`${card} space-y-4 p-5`}>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Registrar colmena</h2>
        <button
          type="button"
          aria-label="Cerrar"
          onClick={onClose}
          className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-sm font-medium text-stone-600">
          Código
          <input
            required
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError('');
            }}
            placeholder="SM-004"
            className={field}
          />
        </label>
        <label className="space-y-1 text-sm font-medium text-stone-600">
          Nombre
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Colmena Piloto Oriente"
            className={field}
          />
        </label>
        <label className="space-y-1 text-sm font-medium text-stone-600">
          Configuración
          <select
            value={configuration}
            onChange={(e) => setConfiguration(e.target.value as HiveConfiguration)}
            className={field}
          >
            {HIVE_CONFIG_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium text-stone-600">
          Fecha de instalación
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-[#A3342F]">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-11 rounded-xl px-4 font-semibold text-stone-600 hover:bg-stone-100"
        >
          Cancelar
        </button>
        <ForestButton type="submit" className="h-11 px-6">
          Guardar colmena
        </ForestButton>
      </div>
    </form>
  );
}

/* ───────────── Buscador, filtro, formulario y carrusel ───────────── */

function HiveBrowser({
  hives,
  visible,
  q,
  setQ,
  filter,
  setFilter,
  selected,
  onSelect,
  action,
  form,
}: {
  hives: PilotHive[];
  visible: PilotHive[];
  q: string;
  setQ: (v: string) => void;
  filter: 'Todas' | HiveStatus;
  setFilter: (f: 'Todas' | HiveStatus) => void;
  selected?: string;
  onSelect: (code: string) => void;
  action: React.ReactNode;
  form?: React.ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const scroll = (dir: 1 | -1) =>
    track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.7, behavior: 'smooth' });

  // Mantiene la colmena elegida a la vista dentro del carrusel
  useEffect(() => {
    if (!selected) return;
    track.current
      ?.querySelector<HTMLElement>(`[data-code="${selected}"]`)
      ?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [selected]);

  // Cierra el menú de filtro al hacer clic fuera o con Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const arrow =
    'grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#E4E6DF] bg-white transition hover:border-[#1F4E2E] disabled:opacity-40';

  return (
    <div className="space-y-4">
      {/* Fila 1: buscador + filtrar + registrar */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative block w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por número o nombre"
            aria-label="Buscar colmenas por número o nombre"
            className="h-11 w-full rounded-full border border-[#E4E6DF] bg-white pl-11 pr-4 focus:border-[#1F4E2E] focus:outline-none"
          />
        </label>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className={`flex h-11 items-center gap-2 rounded-full border px-4 font-semibold transition ${
              filter !== 'Todas' || menuOpen
                ? 'border-[#1F4E2E] bg-[#E8F3EC] text-[#1F4E2E]'
                : 'border-[#E4E6DF] bg-white text-stone-700 hover:border-[#1F4E2E]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filtrar
            {filter !== 'Todas' && (
              <span className="flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-xs">
                <span className={`h-2 w-2 rounded-full ${TONE[filter].dot}`} />
                {filter}
              </span>
            )}
          </button>

          {menuOpen && (
            <div
              role="listbox"
              aria-label="Filtrar por estado"
              className="absolute left-0 top-[calc(100%+8px)] z-30 w-60 rounded-2xl border border-[#E4E6DF] bg-white p-2 shadow-xl"
            >
              <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-stone-400">
                Estado de la colmena
              </p>
              {(['Todas', ...levels] as const).map((f) => {
                const n = f === 'Todas' ? hives.length : hives.filter((h) => evaluateHive(h) === f).length;
                const on = filter === f;
                return (
                  <button
                    key={f}
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => {
                      setFilter(f);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                      on ? 'bg-[#E8F3EC] font-semibold text-[#1F4E2E]' : 'hover:bg-stone-100'
                    }`}
                  >
                    {f === 'Todas' ? (
                      <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
                    ) : (
                      <span className={`h-2.5 w-2.5 rounded-full ${TONE[f].dot}`} />
                    )}
                    <span className="flex-1">{f}</span>
                    <span className="text-sm tabular-nums text-stone-500">{n}</span>
                    {on && <Check className="h-4 w-4" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {action}
      </div>

      {/* Formulario justo arriba de las tarjetas */}
      {form}

      {/* Fila 2: flecha izquierda, tarjetas, flecha derecha */}
      {visible.length > 0 && (
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Anterior" onClick={() => scroll(-1)} className={arrow}>
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div
            ref={track}
            className="flex min-w-0 flex-1 snap-x gap-4 overflow-x-auto scroll-smooth px-1 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {visible.map((h) => {
              const st = evaluateHive(h);
              const active = h.code === selected;
              return (
                <button
                  key={h.code}
                  data-code={h.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(h.code)}
                  className={`flex w-[292px] shrink-0 snap-start items-center gap-4 rounded-3xl p-4 text-left text-white shadow-md transition ${
                    TONE[st].bg
                  } ${
                    active
                      ? 'ring-2 ring-[#1F4E2E] ring-offset-2 ring-offset-[#F3F5F0]'
                      : 'opacity-90 hover:-translate-y-0.5 hover:opacity-100 hover:shadow-lg'
                  }`}
                >
                  <span className="relative block h-[92px] w-[92px] shrink-0">
                    <HealthRing score={healthScore(h)} />
                    <span className="absolute inset-[14%] rounded-full bg-white/10" aria-hidden />
                    <span className="absolute inset-0 grid place-items-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={BEE_SRC}
                        alt=""
                        className="object-contain drop-shadow-md"
                        style={{
                          width: '58%',
                          height: '58%',
                          transform: `rotate(${BEE_ROTATION_DEG}deg)`,
                        }}
                      />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-xl leading-tight">{h.code}</strong>
                    <span className="block truncate text-sm text-white/85">{h.name}</span>
                    <span className="mt-2 flex items-center gap-2 whitespace-nowrap text-sm font-semibold">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[#1A261E]">
                        <span className={`h-2 w-2 rounded-full ${TONE[st].dot}`} />
                        {st}
                      </span>
                      <span className="tabular-nums">{healthScore(h)} %</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <button type="button" aria-label="Siguiente" onClick={() => scroll(1)} className={arrow}>
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ───────────── Detalle de una colmena ───────────── */

function Detail({ hive, onSimulate }: { hive: PilotHive; onSimulate: (s: HiveStatus) => void }) {
  const [listening, setListening] = useState(false);
  useHiveSound(hive.soundHz, listening);

  const level = evaluateHive(hive);
  const rs = readings(hive);
  const score = healthScore(hive);
  const [headline, detail] = verdictCopy(level);

  return (
    <div className="space-y-4">
      <section
        className={`relative overflow-hidden rounded-3xl border border-white/25 p-5 text-white shadow-lg backdrop-blur-md transition-colors duration-700 sm:p-7 ${TONE[level].detailBg}`}
      >
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-white/75">
              {hive.code} · {hive.name} · {HIVE_CONFIG_LABEL[hive.configuration]} · Instalada {hive.installed}
            </p>
            <h2 className="text-2xl font-bold sm:text-3xl">{headline}</h2>
            {detail && <p className="text-sm text-white/85">{detail}</p>}
          </div>
          <label className="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 py-1 pl-3 pr-1 text-xs text-white/85">
            Demo
            <select
              value={level}
              onChange={(e) => onSimulate(e.target.value as HiveStatus)}
              aria-label="Simular estado de la colmena"
              className="h-8 rounded-full border-0 bg-white/20 px-3 text-sm font-semibold text-white focus:outline-2 focus:outline-white [&>option]:text-[#1A261E]"
            >
              {levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_1.25fr_1fr]">
          {/* Izquierda: temperatura, humedad, peso */}
          <div className="space-y-4">
            {rs.slice(0, 3).map(({ icon: Icon, label, hint, value }) => (
              <div key={label} className={glass}>
                <span className="flex items-center gap-2 text-sm text-white/85">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/20">
                    <Icon className="h-4 w-4" />
                  </span>
                  {label}
                </span>
                <p className="mt-2 text-4xl font-semibold tabular-nums">{value}</p>
                <p className="text-sm text-white/75">{hint}</p>
              </div>
            ))}
          </div>

          {/* Centro: abeja dentro del anillo */}
          <div className={`${glass} flex flex-col items-center justify-center`}>
            <div className="relative aspect-square w-full max-w-[400px]">
              <HealthRing score={score} />
              <div className="absolute inset-[11%] rounded-full bg-white/10" aria-hidden />
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={BEE_SRC}
                  alt="Abeja"
                  className="bee-float object-contain drop-shadow-xl"
                  style={{
                    width: `${BEE_SIZE_PCT}%`,
                    height: `${BEE_SIZE_PCT}%`,
                    ['--bee-rot' as string]: `${BEE_ROTATION_DEG}deg`,
                  }}
                />
              </div>
            </div>
            <p className="mt-4 text-5xl font-semibold tabular-nums">
              {score}
              <span className="text-2xl"> %</span>
            </p>
            <p className="text-sm text-white/80">Indicadores en rango óptimo</p>
          </div>

          {/* Derecha: video en vivo, sonido, análisis */}
          <div className="space-y-4">
            <div className={`${glass} p-2`}>
              <div className="relative aspect-video overflow-hidden rounded-xl bg-stone-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={hive.aiImageUrl}
                  alt={`Cámara de la piquera de ${hive.code}`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-sm font-semibold">
                  <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />
                  En vivo
                </span>
                <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1 text-sm tabular-nums">
                  <Camera className="h-3.5 w-3.5" />
                  {hive.aiTrafficPerMin}/min
                </span>
              </div>
            </div>

            <div className={glass}>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setListening((v) => !v)}
                  aria-pressed={listening}
                  aria-label={listening ? 'Detener sonido de la colmena' : 'Escuchar la colmena'}
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-[#1A261E] transition hover:scale-105"
                >
                  {listening ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">Escuchar colmena</p>
                  <p className="text-sm text-white/80">
                    {hive.soundHz} Hz, {hive.soundPattern}
                  </p>
                </div>
              </div>
            </div>

            <div className={`${glass} space-y-3 text-sm`}>
              <p>
                <strong>Análisis IA:</strong> {hive.aiBehavior}{' '}
                <span className="text-white/75">({hive.aiConfidence} % de confianza)</span>
              </p>
              <p className="text-white/80">
                {hive.aiVarroaDetected ? 'Posible Varroa detectada.' : 'Sin Varroa detectada.'}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-white/20 pt-3 text-white/80">
                <span className="flex items-center gap-1.5">
                  <Radio className="h-4 w-4" />
                  {hive.rssi}
                </span>
                <span className="flex items-center gap-1.5">
                  <Battery className="h-4 w-4" />
                  {hive.batteryPct} % ({num(hive.volt)} V)
                </span>
                <span>{hive.last}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ───────────── Vista principal (una sola vista) ───────────── */

export function HivesView() {
  const [hives, setHives] = useState(PILOT_HIVES);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'Todas' | HiveStatus>('Todas');
  const [selected, setSelected] = useState<string>(PILOT_HIVES[0].code);
  const [showForm, setShowForm] = useState(false);

  const term = q.trim().toLowerCase();
  const visible = hives.filter(
    (h) => (filter === 'Todas' || evaluateHive(h) === filter) && `${h.code} ${h.name}`.toLowerCase().includes(term)
  );
  // Si la colmena elegida queda fuera del filtro, se muestra la primera que coincida
  const hive = visible.find((h) => h.code === selected) ?? visible[0];

  const simulate = (preset: HiveStatus) =>
    setHives((prev) => prev.map((h) => (h.code === hive?.code ? { ...h, ...PRESETS[preset] } : h)));

  const addHive = (h: PilotHive) => {
    setHives((prev) => [...prev, h]);
    setQ('');
    setFilter('Todas');
    setSelected(h.code);
    setShowForm(false);
  };

  return (
    <div className="w-full space-y-5 text-[#1A261E]">
      <style>{`
        .bee-float { animation: bee-float 4s ease-in-out infinite; }
        @keyframes bee-float {
          0%, 100% { transform: rotate(var(--bee-rot)) translateY(0); }
          50% { transform: rotate(var(--bee-rot)) translateY(-3%); }
        }
        @media (prefers-reduced-motion: reduce) { .bee-float { animation: none; transform: rotate(var(--bee-rot)); } }
      `}</style>

      <header className="space-y-0.5">
        <h1
          className="text-[18px] font-bold tracking-wide sm:text-[20px]"
          style={{ fontFamily: "'LemonMilk', sans-serif" }}
        >
          Monitoreo de Colmenas
        </h1>
        <span className="block text-sm text-stone-500">
          Prueba piloto en San Cristóbal, Medellín (2.500 m)
        </span>
      </header>

      <HiveBrowser
        hives={hives}
        visible={visible}
        q={q}
        setQ={setQ}
        filter={filter}
        setFilter={setFilter}
        selected={hive?.code}
        onSelect={setSelected}
        action={
          <ForestButton onClick={() => setShowForm((v) => !v)} aria-expanded={showForm} className="h-11 px-5">
            <Plus className="h-5 w-5" /> Registrar colmena
          </ForestButton>
        }
        form={
          showForm && (
            <AddHiveForm
              existing={hives.map((h) => h.code)}
              onAdd={addHive}
              onClose={() => setShowForm(false)}
            />
          )
        }
      />

      {hive ? (
        <Detail key={hive.code} hive={hive} onSimulate={simulate} />
      ) : (
        <p className={`${card} p-10 text-center text-stone-500`}>
          No se encontraron colmenas con esa búsqueda o estado.
        </p>
      )}
    </div>
  );
}

export default HivesView;