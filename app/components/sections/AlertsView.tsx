'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellRing,
  Camera,
  Check,
  CheckCircle2,
  Droplets,
  Scale,
  ShieldAlert,
  Thermometer,
  Volume2,
  type LucideIcon,
} from 'lucide-react';

/* ═════════════════════════════════════════════════════════════════════
   1 · MODELO Y MOTOR DE REGLAS
   Las alertas NO son datos fijos: se generan al evaluar cada lectura
   contra los rangos permitidos de cada variable.
   ═════════════════════════════════════════════════════════════════════ */

type VarKey = 'temperatura' | 'humedad' | 'peso' | 'sonido' | 'camara';
type Severity = 'critica' | 'advertencia';
type ZoneLevel = 'ok' | 'warn' | 'crit';
type Zone = { from: number; to: number; level: ZoneLevel };

interface Series {
  base: number;
  min: number;
  max: number;
  drift: number;
  unit: string;
  label: string;
  band?: [number, number];
}

type Visual =
  | { kind: 'gauge'; min: number; max: number; value: number; unit: string; zones: Zone[]; series: Series }
  | { kind: 'series'; series: Series }
  | { kind: 'spectrum'; hz: number; mode: 'peak' | 'stress' | 'low' | 'normal'; band?: [number, number] }
  | { kind: 'traffic'; actual: number; baseline: number }
  | { kind: 'detect'; count: number; label: string };

interface Alert {
  id: string;
  hive: string;
  hiveName: string;
  variable: VarKey;
  severity: Severity;
  title: string;
  value: string;
  rule: string;
  optimal: string;
  meaning: string;
  action: string;
  since: string;
  persistence: string;
  visual: Visual;
}

interface Reading {
  hive: string;
  name: string;
  temp: { v: number; consecutive: number; since: string };
  hum: { v: number; hoursSustained: number; since: string };
  peso: {
    kg: number;
    kgPerHour: number;
    kgPerDay: number;
    daysLosing: number;
    othersGaining: boolean;
    flow: boolean;
    season: 'flujo' | 'escasez';
    since: string;
  };
  sonido: {
    hz: number;
    monotone: boolean;
    rising: boolean;
    lowBandRise: boolean;
    stressBand: boolean;
    since: string;
  };
  camara: {
    perMin: number;
    baseline: number;
    activityHours: boolean;
    goodWeather: boolean;
    varroa: number;
    dwv: boolean;
    since: string;
  };
}

const n1 = (v: number) => v.toFixed(1).replace('.', ',');

// Lecturas de DEMOSTRACIÓN (se reemplazan por la telemetría real del broker)
const READINGS: Reading[] = [
  {
    hive: 'SM-001',
    name: 'Colmena Piloto Norte',
    temp: { v: 34.8, consecutive: 0, since: '' },
    hum: { v: 61, hoursSustained: 0, since: '' },
    peso: { kg: 34.2, kgPerHour: 0.12, kgPerDay: 0.9, daysLosing: 0, othersGaining: true, flow: true, season: 'flujo', since: '' },
    sonido: { hz: 340, monotone: false, rising: false, lowBandRise: false, stressBand: false, since: '' },
    camara: { perMin: 48, baseline: 50, activityHours: true, goodWeather: true, varroa: 0, dwv: false, since: '' },
  },
  {
    hive: 'SM-002',
    name: 'Colmena Piloto Centro',
    temp: { v: 31.4, consecutive: 3, since: 'hace 45 min' },
    hum: { v: 72.5, hoursSustained: 6, since: 'hace 6 h' },
    peso: { kg: 28.5, kgPerHour: 0.05, kgPerDay: 0.4, daysLosing: 0, othersGaining: true, flow: true, season: 'flujo', since: '' },
    sonido: { hz: 310, monotone: false, rising: false, lowBandRise: false, stressBand: false, since: '' },
    camara: { perMin: 44, baseline: 46, activityHours: true, goodWeather: true, varroa: 0, dwv: false, since: '' },
  },
  {
    hive: 'SM-003',
    name: 'Colmena Piloto Sur',
    temp: { v: 28.9, consecutive: 6, since: 'hace 1 h 30 min' },
    hum: { v: 58, hoursSustained: 0, since: '' },
    peso: { kg: 22.4, kgPerHour: -2.1, kgPerDay: -2.4, daysLosing: 1, othersGaining: true, flow: true, season: 'flujo', since: 'hace 25 min' },
    sonido: { hz: 235, monotone: true, rising: true, lowBandRise: false, stressBand: false, since: 'hace 2 h' },
    camara: { perMin: 12, baseline: 46, activityHours: true, goodWeather: true, varroa: 0, dwv: false, since: 'hace 40 min' },
  },
  {
    hive: 'SM-008',
    name: 'Colmena 008',
    temp: { v: 35.1, consecutive: 0, since: '' },
    hum: { v: 78, hoursSustained: 30, since: 'hace 30 h' },
    peso: { kg: 31.0, kgPerHour: 0.08, kgPerDay: 0.6, daysLosing: 0, othersGaining: true, flow: true, season: 'flujo', since: '' },
    sonido: { hz: 380, monotone: false, rising: false, lowBandRise: false, stressBand: false, since: '' },
    camara: { perMin: 31, baseline: 50, activityHours: true, goodWeather: true, varroa: 0, dwv: false, since: 'hace 1 h' },
  },
  {
    hive: 'SM-021',
    name: 'Colmena 021',
    temp: { v: 34.2, consecutive: 0, since: '' },
    hum: { v: 66, hoursSustained: 0, since: '' },
    peso: { kg: 29.7, kgPerHour: 0, kgPerDay: 0.0, daysLosing: 0, othersGaining: true, flow: true, season: 'flujo', since: 'hace 1 día' },
    sonido: { hz: 330, monotone: false, rising: false, lowBandRise: false, stressBand: false, since: '' },
    camara: { perMin: 47, baseline: 48, activityHours: true, goodWeather: true, varroa: 4, dwv: false, since: 'hace 3 h' },
  },
];

const INITIAL_CLOSED = ['SM-021-peso-meseta'];

function evaluate(r: Reading): Alert[] {
  const out: Alert[] = [];
  const base = { hive: r.hive, hiveName: r.name };

  /* ── Temperatura interna (nido de cría) ───────────────────────────── */
  {
    const { v, consecutive, since } = r.temp;
    if (v < 33 || v > 36) {
      const low = v < 33;
      const severity: Severity = v < 30 || v > 38 ? 'critica' : 'advertencia';
      out.push({
        ...base,
        id: `${r.hive}-temperatura`,
        variable: 'temperatura',
        severity,
        title: low ? 'Temperatura del nido por debajo del rango' : 'Temperatura del nido por encima del rango',
        value: `${n1(v)} °C`,
        rule:
          severity === 'critica'
            ? low
              ? 'Crítica: menos de 30 °C'
              : 'Crítica: más de 38 °C'
            : low
            ? 'Advertencia: entre 30 y 33 °C'
            : 'Advertencia: entre 36 y 38 °C',
        optimal: 'Óptimo 33 – 36 °C (centro del nido: 34 – 35 °C)',
        meaning: low
          ? 'La colonia pudo dejar de regular esta zona: ausencia de cría, pérdida de población, enjambrazón o el grupo se alejó del sensor.'
          : 'Estrés térmico: la colonia no logra enfriar el nido y el desarrollo de huevos y larvas queda en riesgo.',
        action:
          severity === 'critica'
            ? 'Inspeccionar hoy: confirmar presencia de cría y de reina.'
            : 'Vigilar las próximas lecturas; si persiste, programar inspección.',
        since,
        persistence: `${consecutive} lecturas consecutivas fuera de rango`,
        visual: {
          kind: 'gauge',
          min: 24,
          max: 42,
          value: v,
          unit: '°C',
          zones: [
            { from: 24, to: 30, level: 'crit' },
            { from: 30, to: 33, level: 'warn' },
            { from: 33, to: 36, level: 'ok' },
            { from: 36, to: 38, level: 'warn' },
            { from: 38, to: 42, level: 'crit' },
          ],
          series: { base: 34.5, min: 26, max: 40, drift: v - 34.5, unit: '°C', label: 'Temperatura (°C)', band: [33, 36] },
        },
      });
    }
  }

  /* ── Humedad relativa ─────────────────────────────────────────────── */
  {
    const { v, hoursSustained, since } = r.hum;
    if (v < 50 || v > 70) {
      const low = v < 50;
      const severity: Severity = v < 45 || (v > 75 && hoursSustained >= 24) ? 'critica' : 'advertencia';
      out.push({
        ...base,
        id: `${r.hive}-humedad`,
        variable: 'humedad',
        severity,
        title: low ? 'Humedad relativa baja' : 'Humedad relativa alta',
        value: `${n1(v)} %`,
        rule:
          severity === 'critica'
            ? low
              ? 'Crítica: menos de 45 %'
              : 'Crítica: más de 75 % por 24 h o más'
            : low
            ? 'Advertencia: entre 45 y 50 %'
            : 'Advertencia: entre 70 y 75 % (o más de 75 % por menos de 24 h)',
        optimal: 'Óptimo 50 – 70 %',
        meaning: low
          ? 'Riesgo de desecación de las larvas.'
          : 'Impide la correcta ventilación, favorece enfermedades fúngicas (pollo escayolado) y la miel pierde calidad o cristaliza antes de tiempo.',
        action:
          severity === 'critica'
            ? 'Revisar ventilación y la piquera en la próxima visita.'
            : 'Comparar con la línea base de la colmena y vigilar tendencia.',
        since,
        persistence: hoursSustained > 0 ? `Fuera de rango hace ${hoursSustained} h` : 'Lecturas recientes fuera de rango',
        visual: {
          kind: 'gauge',
          min: 30,
          max: 95,
          value: v,
          unit: '%',
          zones: [
            { from: 30, to: 45, level: 'crit' },
            { from: 45, to: 50, level: 'warn' },
            { from: 50, to: 70, level: 'ok' },
            { from: 70, to: 75, level: 'warn' },
            { from: 75, to: 95, level: 'crit' },
          ],
          series: { base: 62, min: 40, max: 92, drift: v - 62, unit: '%', label: 'Humedad relativa (%)', band: [50, 70] },
        },
      });
    }
  }

  /* ── Peso (se evalúa por variación, no por valor absoluto) ───────── */
  {
    const p = r.peso;
    const optimal = 'Normal: ±0,2 a ±0,5 kg por salida de pecoreadoras; +0,5 a +3 kg/día en flujo de néctar';
    const mkSeries = (delta: number): Series => ({
      base: p.kg - delta,
      min: p.kg - Math.abs(delta) - 4,
      max: p.kg + Math.abs(delta) + 4,
      drift: delta,
      unit: 'kg',
      label: 'Peso total (kg)',
    });

    if (p.kgPerHour <= -1.5) {
      out.push({
        ...base,
        id: `${r.hive}-peso-caida`,
        variable: 'peso',
        severity: 'critica',
        title: 'Caída súbita de peso',
        value: `${n1(p.kgPerHour)} kg/h`,
        rule: 'Crítica: pérdida de 1,5 kg/h o más',
        optimal,
        meaning:
          'Alta probabilidad de enjambrazón (salida masiva de abejas). Si la pérdida supera 5 kg puede tratarse de un ataque o de la caída de la caja.',
        action: 'Revisar la colmena de inmediato y confirmar si hubo enjambre.',
        since: p.since,
        persistence: `Variación del día: ${n1(p.kgPerDay)} kg`,
        visual: { kind: 'series', series: mkSeries(p.kgPerHour * 1.4) },
      });
    }
    if (p.season === 'escasez' && p.kg < 20) {
      const crit = p.kg < 15;
      out.push({
        ...base,
        id: `${r.hive}-peso-inanicion`,
        variable: 'peso',
        severity: crit ? 'critica' : 'advertencia',
        title: 'Riesgo de inanición',
        value: `${n1(p.kg)} kg`,
        rule: crit ? 'Crítica: menos de 15 kg en escasez' : 'Advertencia: menos de 20 kg en escasez',
        optimal,
        meaning: 'Las reservas son insuficientes para la época de escasez.',
        action: 'Preparar alimentación de emergencia.',
        since: p.since,
        persistence: 'Peso total bajo en época de escasez',
        visual: { kind: 'series', series: mkSeries(-0.3) },
      });
    }
    if (p.daysLosing >= 3 && p.kgPerDay <= -0.3 && p.kgPerDay >= -0.5 && p.othersGaining) {
      out.push({
        ...base,
        id: `${r.hive}-peso-pillaje`,
        variable: 'peso',
        severity: 'advertencia',
        title: 'Sospecha de pillaje o intoxicación',
        value: `${n1(p.kgPerDay * 1000)} g/día`.replace(',0', ''),
        rule: 'Advertencia: pérdida de 300 – 500 g/día mientras el resto del apiario gana',
        optimal,
        meaning: 'Otras abejas podrían estar robando la miel, o hay enfermedad o intoxicación.',
        action: 'Reducir la piquera e inspeccionar señales de robo.',
        since: p.since,
        persistence: `${p.daysLosing} días seguidos perdiendo peso`,
        visual: { kind: 'series', series: mkSeries(p.kgPerDay * p.daysLosing) },
      });
    }
    if (p.flow && Math.abs(p.kgPerDay) < 0.05) {
      out.push({
        ...base,
        id: `${r.hive}-peso-meseta`,
        variable: 'peso',
        severity: 'advertencia',
        title: 'Meseta de peso en pleno flujo',
        value: '0 g/día',
        rule: 'Advertencia: sin ganancia de peso durante el flujo de néctar',
        optimal,
        meaning: 'Posible saturación de espacio, falta de reina o preparación para enjambrar.',
        action: 'Evaluar si necesita más alzas y verificar la reina.',
        since: p.since,
        persistence: 'Sin ganancia en el día',
        visual: { kind: 'series', series: mkSeries(0) },
      });
    }
  }

  /* ── Sonido y vibraciones ─────────────────────────────────────────── */
  {
    const s = r.sonido;
    const optimal = 'Normal: zumbido heterogéneo y calmado entre 100 y 600 Hz';
    if (s.monotone && s.hz >= 200 && s.hz <= 280 && s.rising) {
      const crit = s.hz >= 210 && s.hz <= 250;
      out.push({
        ...base,
        id: `${r.hive}-sonido-enjambrazon`,
        variable: 'sonido',
        severity: crit ? 'critica' : 'advertencia',
        title: 'Preparación para enjambrazón',
        value: `${s.hz} Hz`,
        rule:
          crit
            ? 'Crítica: zumbido monótono en 210 – 250 Hz con intensidad creciente'
            : 'Advertencia: zumbido monótono en 200 – 280 Hz',
        optimal,
        meaning: 'El zumbido pasó de aleatorio a monótono y concentrado, un patrón previo a la salida de un enjambre.',
        action: 'Inspeccionar celdas reales y dar espacio a la colonia.',
        since: s.since,
        persistence: 'Intensidad en aumento progresivo',
        visual: { kind: 'spectrum', hz: s.hz, mode: 'peak', band: [200, 280] },
      });
    }
    if (s.lowBandRise) {
      out.push({
        ...base,
        id: `${r.hive}-sonido-orfandad`,
        variable: 'sonido',
        severity: 'critica',
        title: 'Posible ausencia de reina',
        value: 'Bajas frec. ↑',
        rule: 'Crítica: aumento sostenido de amplitud por debajo de 1.080 Hz',
        optimal,
        meaning: 'La colonia se vuelve más ruidosa de forma sostenida. Si se reintroduce la reina, tarda 9 – 10 días en normalizarse.',
        action: 'Verificar presencia de huevos y de reina.',
        since: s.since,
        persistence: 'Ruido elevado y sostenido',
        visual: { kind: 'spectrum', hz: s.hz, mode: 'low', band: [100, 350] },
      });
    }
    if (s.stressBand) {
      out.push({
        ...base,
        id: `${r.hive}-sonido-estres`,
        variable: 'sonido',
        severity: 'advertencia',
        title: 'Estrés, enfermedad o rechazo de reina',
        value: `${s.hz} Hz`,
        rule: 'Advertencia: aumento de energía entre 260 y 320 Hz',
        optimal,
        meaning: 'Incremento de energía en esa banda o "gorjeos" anormales en el análisis espectral.',
        action: 'Realizar una inspección sanitaria completa.',
        since: s.since,
        persistence: 'Detectado en el análisis FFT / MFCC',
        visual: { kind: 'spectrum', hz: s.hz, mode: 'stress', band: [260, 320] },
      });
    }
  }

  /* ── Cámara e inteligencia artificial ─────────────────────────────── */
  {
    const c = r.camara;
    const optimal = 'Normal: tráfico estable en horas de actividad (7:00 a. m. – 5:00 p. m.)';
    const drop = c.baseline > 0 ? 1 - c.perMin / c.baseline : 0;
    if (c.activityHours && c.goodWeather && drop >= 0.3) {
      const crit = drop >= 0.5;
      out.push({
        ...base,
        id: `${r.hive}-camara-trafico`,
        variable: 'camara',
        severity: crit ? 'critica' : 'advertencia',
        title: 'Caída abrupta del tráfico de pecoreo',
        value: `${c.perMin}/min`,
        rule:
          crit
            ? 'Crítica: tráfico 50 % o más por debajo de lo esperado'
            : 'Advertencia: tráfico 30 % o más por debajo de lo esperado',
        optimal,
        meaning: 'Con buen clima en horas de alta actividad puede indicar exposición a pesticidas, estrés ambiental o enjambrazón.',
        action: crit ? 'Inspeccionar hoy y revisar el entorno (fumigaciones).' : 'Revisar el conteo de nuevo en la próxima hora.',
        since: c.since,
        persistence: `${Math.round(drop * 100)} % por debajo del tráfico esperado (${c.baseline}/min)`,
        visual: { kind: 'traffic', actual: c.perMin, baseline: c.baseline },
      });
    }
    if (c.varroa > 0) {
      out.push({
        ...base,
        id: `${r.hive}-camara-varroa`,
        variable: 'camara',
        severity: 'advertencia',
        title: 'Ácaros Varroa detectados',
        value: `${c.varroa} ácaros`,
        rule: 'Advertencia: Varroa destructor identificado sobre las abejas',
        optimal,
        meaning: 'La IA detectó ácaros sobre el tórax o abdomen sin necesidad de una inspección invasiva.',
        action: 'Confirmar con conteo de ácaros y planificar tratamiento.',
        since: c.since,
        persistence: 'Detección por visión por computadora',
        visual: { kind: 'detect', count: c.varroa, label: 'ácaros Varroa en el último análisis' },
      });
    }
    if (c.dwv) {
      out.push({
        ...base,
        id: `${r.hive}-camara-dwv`,
        variable: 'camara',
        severity: 'critica',
        title: 'Síntomas del virus de las alas deformadas',
        value: 'DWV',
        rule: 'Crítica: síntomas visuales de DWV',
        optimal,
        meaning: 'La IA identificó abejas con alas deformadas, asociadas a infestación de Varroa.',
        action: 'Inspección sanitaria inmediata.',
        since: c.since,
        persistence: 'Detección por visión por computadora',
        visual: { kind: 'detect', count: 1, label: 'abejas con síntomas visibles' },
      });
    }
  }

  return out;
}

/* ═════════════════════════════════════════════════════════════════════
   2 · METADATOS VISUALES
   ═════════════════════════════════════════════════════════════════════ */

const VARS: Record<VarKey, { label: string; icon: LucideIcon; optimal: string; chip: string }> = {
  temperatura: { label: 'Temperatura', icon: Thermometer, optimal: 'Óptimo 33 – 36 °C', chip: 'bg-[#FBE7E7] text-[#C85A53]' },
  humedad: { label: 'Humedad', icon: Droplets, optimal: 'Óptimo 50 – 70 %', chip: 'bg-[#E6F0FA] text-[#3B76B8]' },
  peso: { label: 'Peso', icon: Scale, optimal: 'Variación diaria normal', chip: 'bg-[#EEE6F7] text-[#7A55B0]' },
  sonido: { label: 'Sonido', icon: Volume2, optimal: '100 – 600 Hz heterogéneo', chip: 'bg-[#FCEBD6] text-[#B86E14]' },
  camara: { label: 'Cámara IA', icon: Camera, optimal: 'Tráfico estable', chip: 'bg-[#E3F3EA] text-[#2E7D4F]' },
};
const VAR_KEYS = Object.keys(VARS) as VarKey[];

const TONES = {
  blue: { grad: 'from-[#2F5F94] to-[#68A2D6]', dot: 'bg-[#2F5F94]' },
  green: { grad: 'from-[#1F4E2E] to-[#3F9462]', dot: 'bg-[#2E7D4F]' },
  orange: { grad: 'from-[#BF6C18] to-[#E7A552]', dot: 'bg-[#D9822B]' },
  red: { grad: 'from-[#963838] to-[#DB746E]', dot: 'bg-[#C85A53]' },
} as const;
type Tone = keyof typeof TONES;

const ZONE_COLOR: Record<ZoneLevel, string> = { ok: '#2E7D4F', warn: '#E3A04D', crit: '#D9726C' };

const SEV_FILTERS = ['Todas', 'Críticas', 'Advertencias', 'Cerradas'] as const;
type SevFilter = (typeof SEV_FILTERS)[number];

/* ═════════════════════════════════════════════════════════════════════
   3 · UTILIDADES (hooks, series demo)
   ═════════════════════════════════════════════════════════════════════ */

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

function useCountUp(target: number, duration = 900) {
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

function useMounted(delay = 60) {
  const [m, setM] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setM(true), delay);
    return () => window.clearTimeout(id);
  }, [delay]);

  return m;
}

function makeRand(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let s = h >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededSeries(seed: string, s: Series) {
  const rand = makeRand(seed);
  const n = 28;
  const span = s.max - s.min;
  return Array.from({ length: n }, (_, i) => {
    const p = i / (n - 1);
    const noise = (rand() - 0.5) * span * 0.03 * (1 - p * 0.8);
    const ramp = p > 0.6 ? Math.pow((p - 0.6) / 0.4, 2) * s.drift : 0;
    return Math.min(s.max, Math.max(s.min, s.base + noise + ramp));
  });
}

/* ═════════════════════════════════════════════════════════════════════
   4 · COMPONENTES VISUALES
   ═════════════════════════════════════════════════════════════════════ */

function SevBadge({ severity, closed }: { severity: Severity; closed: boolean }) {
  const cfg = closed
    ? { t: 'Cerrada', c: 'bg-[#E3F3EA] text-[#2E7D4F]' }
    : severity === 'critica'
    ? { t: 'Crítica', c: 'bg-[#FBE7E7] text-[#B8433D]' }
    : { t: 'Advertencia', c: 'bg-[#FCEBD6] text-[#B86E14]' };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${cfg.c}`}>
      {cfg.t}
    </span>
  );
}

function Ring({
  pct,
  size = 68,
  stroke = 5.5,
  delay = 150,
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
  tone,
  icon: Icon,
  value,
  label,
  badge,
  pct,
  index,
}: {
  tone: Tone;
  icon: LucideIcon;
  value: number;
  label: string;
  badge: string;
  pct: number;
  index: number;
}) {
  const shown = useCountUp(value);
  const styleTone = TONES[tone];
  return (
    <div
      className={`al-anim al-fade-up group relative overflow-hidden rounded-2xl bg-gradient-to-br ${styleTone.grad} px-5 py-4 text-white shadow-[0_8px_24px_-12px_rgba(0,0,0,.35)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_-14px_rgba(0,0,0,.45)]`}
      style={{ animationDelay: `${index * 90}ms` }}
    >
      <div className="relative flex items-center gap-4">
        <Ring pct={pct} delay={200 + index * 90}>
          <Icon className="h-5 w-5 transition-transform duration-300 group-hover:scale-110" />
        </Ring>
        <div className="min-w-0">
          <div className="text-3xl font-extrabold leading-none tabular-nums">{shown}</div>
          <div className="mt-1 truncate text-sm font-medium text-white/95">{label}</div>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-stone-800 shadow-sm">
            <span className={`h-2 w-2 rounded-full ${styleTone.dot}`} />
            {badge}
            <span className="font-semibold text-stone-500">{pct} %</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function ZoneBar({
  min,
  max,
  zones,
  value,
  unit,
  compact = false,
}: {
  min: number;
  max: number;
  zones: Zone[];
  value?: number;
  unit?: string;
  compact?: boolean;
}) {
  const mounted = useMounted(200);
  const span = max - min;
  const pos = value === undefined ? 0 : Math.min(100, Math.max(0, ((value - min) / span) * 100));
  return (
    <div className={compact ? 'pt-1' : 'pt-7'}>
      <div className="relative">
        <div className={`flex w-full overflow-hidden rounded-full ${compact ? 'h-2' : 'h-3'}`}>
          {zones.map((z, i) => (
            <div
              key={`${z.from}-${z.to}-${i}`}
              className="al-anim al-grow-x h-full origin-left"
              style={{
                width: `${((z.to - z.from) / span) * 100}%`,
                background: ZONE_COLOR[z.level],
                opacity: 0.85,
                animationDelay: `${i * 90}ms`,
              }}
            />
          ))}
        </div>
        {value !== undefined && (
          <div
            className="absolute top-0 -translate-x-1/2 transition-[left] duration-[1100ms] ease-[cubic-bezier(.22,1,.36,1)]"
            style={{ left: `${mounted ? pos : 0}%` }}
          >
            <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#1A261E] px-1.5 py-0.5 text-[10px] font-bold text-white">
              {n1(value)} {unit}
            </span>
            <span className="mt-[-3px] block h-[18px] w-[18px] rounded-full border-[3px] border-[#1A261E] bg-white shadow" />
          </div>
        )}
      </div>
      <div className="mt-2 flex justify-between text-[10px] font-medium text-stone-400">
        <span>
          {min} {unit}
        </span>
        <span>
          {max} {unit}
        </span>
      </div>
    </div>
  );
}

function Sparkline({ seed, series, color }: { seed: string; series: Series; color: string }) {
  const W = 640;
  const H = 150;
  const pad = 10;
  const { line, area, band, last } = useMemo(() => {
    const data = seededSeries(seed, series);
    const x = (i: number) => pad + (i / (data.length - 1)) * (W - pad * 2);
    const y = (v: number) => H - pad - ((v - series.min) / (series.max - series.min)) * (H - pad * 2);
    const pts = data.map((v, i) => [x(i), y(v)] as const);
    const d = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
    return {
      line: d,
      area: `${d} L${pts[pts.length - 1][0]},${H - pad} L${pts[0][0]},${H - pad} Z`,
      band: series.band ? { y1: y(series.band[1]), y2: y(series.band[0]) } : null,
      last: pts[pts.length - 1],
    };
  }, [seed, series]);

  const gid = `fill-${seed.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-36 w-full">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {band && (
        <>
          <rect
            x={pad}
            y={band.y1}
            width={W - pad * 2}
            height={Math.max(0, band.y2 - band.y1)}
            rx="8"
            fill="#2E7D4F"
            opacity=".09"
          />
          <text x={pad + 6} y={band.y1 + 13} fontSize="10" fill="#2E7D4F" opacity=".85">
            rango óptimo
          </text>
        </>
      )}
      <path d={area} fill={`url(#${gid})`} className="al-anim al-fade" />
      <path
        d={line}
        pathLength={1}
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="al-anim al-draw"
      />
      <g className="al-anim al-fade" style={{ animationDelay: '1s' }}>
        <circle cx={last[0]} cy={last[1]} r="9" fill={color} className="al-pulse-dot" />
        <circle cx={last[0]} cy={last[1]} r="4.5" fill="white" stroke={color} strokeWidth="2.5" />
      </g>
    </svg>
  );
}

function Spectrum({
  seed,
  hz,
  mode,
  band,
  color,
}: {
  seed: string;
  hz: number;
  mode: 'peak' | 'stress' | 'low' | 'normal';
  band?: [number, number];
  color: string;
}) {
  const mounted = useMounted(150);
  const F0 = 100;
  const F1 = 600;
  const bars = useMemo(() => {
    const rand = makeRand(seed);
    const N = 30;
    return Array.from({ length: N }, (_, i) => {
      const f = F0 + (i / (N - 1)) * (F1 - F0);
      let a = 0.16 + rand() * 0.26;
      if (mode === 'peak') a += 0.78 * Math.exp(-Math.pow(f - hz, 2) / (2 * 28 * 28));
      else if (mode === 'stress') a += 0.6 * Math.exp(-Math.pow(f - hz, 2) / (2 * 26 * 26));
      else if (mode === 'low') a += 0.5 * (1 - (f - F0) / (F1 - F0));
      return { f, a: Math.min(1, a) };
    });
  }, [seed, hz, mode]);

  return (
    <div>
      <div className="relative flex h-32 items-end gap-[3px]">
        {band && (
          <div
            className="pointer-events-none absolute inset-y-0 rounded-md bg-[#D9822B]/10 ring-1 ring-[#D9822B]/25"
            style={{
              left: `${((band[0] - F0) / (F1 - F0)) * 100}%`,
              width: `${((band[1] - band[0]) / (F1 - F0)) * 100}%`,
            }}
          />
        )}
        {bars.map((b, i) => {
          const inBand = band ? b.f >= band[0] && b.f <= band[1] : false;
          return (
            <div
              key={i}
              className="flex-1 rounded-t-[3px] transition-[height] duration-700 ease-[cubic-bezier(.22,1,.36,1)]"
              style={{
                height: mounted ? `${b.a * 100}%` : '4%',
                transitionDelay: `${i * 18}ms`,
                background: inBand ? color : '#BFD9C8',
              }}
            />
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[10px] font-medium text-stone-400">
        <span>100 Hz</span>
        <span>350 Hz</span>
        <span>600 Hz</span>
      </div>
    </div>
  );
}

function TrafficBars({ actual, baseline, color }: { actual: number; baseline: number; color: string }) {
  const mounted = useMounted(150);
  const max = Math.max(actual, baseline, 1) * 1.1;
  const rows = [
    { label: 'Esperado', v: baseline, c: '#BFD9C8' },
    { label: 'Actual', v: actual, c: color },
  ];
  return (
    <div className="space-y-3 py-1">
      {rows.map((r, i) => (
        <div key={r.label} className="space-y-1">
          <div className="flex justify-between text-[11px] font-semibold">
            <span className="text-stone-500">{r.label}</span>
            <span className="tabular-nums text-[#1A261E]">{r.v} abejas/min</span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full transition-[width] duration-1000 ease-[cubic-bezier(.22,1,.36,1)]"
              style={{
                width: mounted ? `${(r.v / max) * 100}%` : '0%',
                background: r.c,
                transitionDelay: `${i * 150}ms`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function DetectCard({ count, label, color }: { count: number; label: string; color: string }) {
  const shown = useCountUp(count, 700);
  return (
    <div className="flex items-center gap-4 py-1">
      <span className="relative flex h-16 w-16 shrink-0 items-center justify-center">
        <span className="al-ping absolute inset-0 rounded-full" style={{ background: color, opacity: 0.35 }} />
        <span
          className="relative flex h-16 w-16 items-center justify-center rounded-full text-3xl font-extrabold text-white"
          style={{ background: color }}
        >
          {shown}
        </span>
      </span>
      <div className="text-sm font-semibold text-[#1A261E]">{label}</div>
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════════
   5 · PANEL DE DETALLE
   ═════════════════════════════════════════════════════════════════════ */

function DetailPanel({
  alert,
  closed,
  index,
  count,
  onPrev,
  onNext,
  onResolve,
}: {
  alert: Alert;
  closed: boolean;
  index: number;
  count: number;
  onPrev: () => void;
  onNext: () => void;
  onResolve: () => void;
}) {
  const v = VARS[alert.variable];
  const VarIcon = v.icon;
  const color = closed ? '#2E7D4F' : alert.severity === 'critica' ? '#C85A53' : '#D9822B';
  const vis = alert.visual;

  const rows: [string, string][] = [
    ['Regla disparada', alert.rule],
    ['Rango esperado', alert.optimal],
    ['Qué significa', alert.meaning],
    ['Acción sugerida', closed ? 'Evento verificado; sin acciones pendientes.' : alert.action],
    ['Persistencia', alert.persistence],
  ];

  return (
    <div className="al-anim al-fade-up relative overflow-hidden p-5 lg:col-span-7">
      <span className="pointer-events-none absolute -right-2 -top-6 select-none text-[130px] font-black leading-none text-stone-100">
        {String(index + 1).padStart(2, '0')}
      </span>
      <div className="relative">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-stone-500">
          <VarIcon className="h-4 w-4 text-[#2E7D4F]" />
          Sensor · {v.label}
        </div>
        <h3 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight text-[#1A261E]">{alert.title}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
          <SevBadge severity={alert.severity} closed={closed} />
          <span className="font-mono font-bold text-stone-600">{alert.hive}</span>
          <span className="text-stone-500">· {alert.hiveName}</span>
          {alert.since && <span className="text-stone-400">· {alert.since}</span>}
        </div>

        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="text-5xl font-extrabold leading-none tracking-tight tabular-nums" style={{ color }}>
            {alert.value}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-stone-400">Lectura que disparó la alerta</div>
        </div>

        <div className="mt-4 rounded-2xl border border-stone-100 bg-[#FAF9F5]/70 p-3">
          {vis.kind === 'gauge' && (
            <>
              <ZoneBar min={vis.min} max={vis.max} zones={vis.zones} value={vis.value} unit={vis.unit} />
              <div className="mt-3 border-t border-stone-100 pt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">
                Últimas 24 h · {vis.series.label}
              </div>
              <Sparkline seed={alert.id} series={vis.series} color={color} />
            </>
          )}
          {vis.kind === 'series' && (
            <>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">
                Últimas 24 h · {vis.series.label}
              </div>
              <Sparkline seed={alert.id} series={vis.series} color={color} />
            </>
          )}
          {vis.kind === 'spectrum' && (
            <>
              <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">
                <span>Espectro de frecuencias</span>
                <span className="font-medium normal-case tracking-normal">Banda de alerta resaltada</span>
              </div>
              <Spectrum seed={alert.id} hz={vis.hz} mode={vis.mode} band={vis.band} color={color} />
            </>
          )}
          {vis.kind === 'traffic' && (
            <>
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">Tráfico en la piquera</div>
              <TrafficBars actual={vis.actual} baseline={vis.baseline} color={color} />
            </>
          )}
          {vis.kind === 'detect' && <DetectCard count={vis.count} label={vis.label} color={color} />}
          <div className="mt-1 text-right text-[10px] text-stone-400">Datos de demostración</div>
        </div>

        <dl className="mt-3 divide-y divide-stone-100 text-xs">
          {rows.map(([k, val], i) => (
            <div
              key={k}
              className="al-anim al-fade-up grid grid-cols-3 gap-3 py-2.5"
              style={{ animationDelay: `${200 + i * 70}ms` }}
            >
              <dt className="text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">{k}</dt>
              <dd className="col-span-2 text-right font-semibold text-[#1A261E]">{val}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={closed}
            onClick={onResolve}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition-all duration-300 active:scale-95 ${
              closed
                ? 'cursor-default bg-[#EAF3EC] text-[#2E7D4F]'
                : 'bg-[#1F4E2E] text-white shadow-sm hover:-translate-y-0.5 hover:bg-[#256338] hover:shadow-md'
            }`}
          >
            {closed ? <CheckCircle2 className="al-pop h-4 w-4" /> : <Check className="h-4 w-4" />}
            {closed ? 'Revisada' : 'Marcar revisada'}
          </button>
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-600">
            <button
              type="button"
              onClick={onPrev}
              className="group flex items-center gap-1 rounded-full px-3 py-1.5 transition hover:bg-stone-100 hover:text-[#1F4E2E]"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              Anterior
            </button>
            <span className="tabular-nums text-stone-400">
              {index + 1}/{count}
            </span>
            <button
              type="button"
              onClick={onNext}
              className="group flex items-center gap-1 rounded-full px-3 py-1.5 transition hover:bg-stone-100 hover:text-[#1F4E2E]"
            >
              Siguiente
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════════
   6 · VISTA PRINCIPAL
   ═════════════════════════════════════════════════════════════════════ */

export function AlertsView() {
  const [varFilter, setVarFilter] = useState<VarKey | 'todas'>('todas');
  const [sevFilter, setSevFilter] = useState<SevFilter>('Todas');
  const [resolved, setResolved] = useState<string[]>(INITIAL_CLOSED);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const all = useMemo(() => READINGS.flatMap(evaluate), []);
  const resolvedSet = useMemo(() => new Set(resolved), [resolved]);
  const isClosed = (a: Alert) => resolvedSet.has(a.id);
  const active = useMemo(() => all.filter((a) => !resolvedSet.has(a.id)), [all, resolvedSet]);

  const sevRank = (a: Alert) => (isClosed(a) ? 2 : a.severity === 'critica' ? 0 : 1);

  const visible = useMemo(
    () =>
      all
        .filter((a) => varFilter === 'todas' || a.variable === varFilter)
        .filter((a) => {
          if (sevFilter === 'Todas') return true;
          if (sevFilter === 'Cerradas') return isClosed(a);
          if (isClosed(a)) return false;
          return sevFilter === 'Críticas' ? a.severity === 'critica' : a.severity === 'advertencia';
        })
        .sort((a, b) => sevRank(a) - sevRank(b)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, varFilter, sevFilter, resolvedSet]
  );

  const selected = visible.find((a) => a.id === selectedId) ?? visible[0] ?? null;
  const selectedIndex = selected ? visible.findIndex((a) => a.id === selected.id) : -1;

  const total = all.length;
  const critCount = active.filter((a) => a.severity === 'critica').length;
  const warnCount = active.filter((a) => a.severity === 'advertencia').length;
  const closedCount = total - active.length;
  const pctOf = (n: number) => (total ? Math.round((n / total) * 100) : 0);

  const go = (dir: 1 | -1) => {
    if (!visible.length) return;
    setSelectedId(visible[(selectedIndex + dir + visible.length) % visible.length].id);
  };

  const sevIndex = SEV_FILTERS.indexOf(sevFilter);

  const worstFor = (v: VarKey, hive?: string): ZoneLevel => {
    const list = active.filter((a) => a.variable === v && (!hive || a.hive === hive));
    if (list.some((a) => a.severity === 'critica')) return 'crit';
    if (list.length) return 'warn';
    return 'ok';
  };

  const pickCell = (hive: string, v: VarKey) => {
    const found = [...all]
      .filter((a) => a.hive === hive && a.variable === v)
      .sort((a, b) => sevRank(a) - sevRank(b))[0];
    if (!found) return;
    setVarFilter(v);
    setSevFilter('Todas');
    setSelectedId(found.id);
  };

  return (
    <div className="space-y-5">
      <style>{CSS}</style>

      {/* 1 · Encabezado */}
      <div className="al-anim al-fade-up flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            className="text-[18px] font-bold tracking-wide text-[#1A261E] sm:text-[20px]"
            style={{ fontFamily: "'LemonMilk', sans-serif" }}
          >
            Alertas
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Se activan cuando una variable sale de su rango permitido · Finca Santa Marta
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-stone-600">
          <span className="relative flex h-2 w-2">
            <span className="al-ping absolute inline-flex h-full w-full rounded-full bg-[#2E7D4F]/70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#2E7D4F]" />
          </span>
          Evaluación automática · cada 15 min
        </span>
      </div>

      {/* 2 · Resumen */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GradientKpi tone="blue" icon={Bell} value={total} label="Alertas generadas hoy" badge="Total" pct={100} index={0} />
        <GradientKpi
          tone="green"
          icon={CheckCircle2}
          value={closedCount}
          label="Revisadas y cerradas"
          badge="Cerradas"
          pct={pctOf(closedCount)}
          index={1}
        />
        <GradientKpi
          tone="orange"
          icon={BellRing}
          value={warnCount}
          label="Advertencias activas"
          badge="Advertencia"
          pct={pctOf(warnCount)}
          index={2}
        />
        <GradientKpi
          tone="red"
          icon={ShieldAlert}
          value={critCount}
          label="Críticas activas"
          badge="Crítica"
          pct={pctOf(critCount)}
          index={3}
        />
      </div>

      {/* 3 · Variables monitoreadas */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#1A261E]">Variables monitoreadas</h2>
          <span className="text-[11px] text-stone-500">Toca una para filtrar los eventos</span>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {VAR_KEYS.map((k, i) => {
            const meta = VARS[k];
            const VarIcon = meta.icon;
            const count = active.filter((a) => a.variable === k).length;
            const worst = worstFor(k);
            const selectedTile = varFilter === k;
            const strip = worst === 'crit' ? 'bg-[#D9726C]' : worst === 'warn' ? 'bg-[#E3A04D]' : 'bg-[#3F9462]';
            return (
              <button
                key={k}
                type="button"
                onClick={() => setVarFilter(selectedTile ? 'todas' : k)}
                className={`al-anim al-fade-up group relative overflow-hidden rounded-2xl border bg-white p-3.5 text-left transition-all duration-300 ${
                  selectedTile
                    ? '-translate-y-1 border-[#1F4E2E]/50 shadow-lg ring-2 ring-[#1F4E2E]/25'
                    : 'border-stone-100 shadow-sm hover:-translate-y-1 hover:shadow-md'
                }`}
                style={{ animationDelay: `${300 + i * 70}ms` }}
              >
                <span className={`absolute inset-x-0 top-0 h-1 ${strip} transition-all duration-500 ${selectedTile ? 'h-1.5' : ''}`} />
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 ${meta.chip}`}
                  >
                    <VarIcon className="h-5 w-5" />
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition-colors ${
                      count === 0
                        ? 'bg-[#E3F3EA] text-[#2E7D4F]'
                        : worst === 'crit'
                        ? 'bg-[#FBE7E7] text-[#B8433D]'
                        : 'bg-[#FCEBD6] text-[#B86E14]'
                    }`}
                  >
                    {count === 0 ? 'En rango' : `${count} ${count === 1 ? 'activa' : 'activas'}`}
                  </span>
                </div>
                <div className="mt-3 text-sm font-extrabold text-[#1A261E]">{meta.label}</div>
                <div className="mt-0.5 text-[11px] text-stone-500">{meta.optimal}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4 · Eventos + detalle */}
      <section
        className="al-anim al-fade-up overflow-hidden rounded-3xl border border-stone-100 bg-white shadow-sm"
        style={{ animationDelay: '600ms' }}
      >
        <header className="flex flex-col gap-3 border-b border-stone-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3EC] text-[#1F4E2E]">
              <Bell className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#1A261E]">
                Eventos {varFilter === 'todas' ? 'de todas las variables' : `de ${VARS[varFilter].label.toLowerCase()}`}
              </h2>
              <p className="text-[11px] text-stone-500">Apoyo a la inspección apícola (no diagnóstico clínico).</p>
            </div>
          </div>

          <div className="relative grid w-full grid-cols-4 rounded-full bg-[#F3F1EA] p-1 lg:w-auto lg:min-w-[420px]">
            <span
              className="absolute inset-y-1 left-1 rounded-full bg-[#1F4E2E] shadow-sm transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)]"
              style={{ width: 'calc((100% - 8px) / 4)', transform: `translateX(${sevIndex * 100}%)` }}
            />
            {SEV_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSevFilter(f)}
                className={`relative z-10 truncate rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors duration-300 ${
                  sevFilter === f ? 'text-white' : 'text-stone-600 hover:text-[#1F4E2E]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </header>

        {selected ? (
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="max-h-[640px] space-y-2 overflow-y-auto p-3 lg:col-span-5 lg:border-r lg:border-stone-100">
              {visible.map((a, i) => {
                const meta = VARS[a.variable];
                const VarIcon = meta.icon;
                const closed = isClosed(a);
                const isActive = a.id === selected.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setSelectedId(a.id)}
                    className={`al-anim al-slide-in group relative flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-300 ${
                      isActive
                        ? 'border-[#1F4E2E]/40 bg-[#EAF3EC] shadow-md'
                        : 'border-stone-100 bg-[#FAF9F5]/80 hover:-translate-y-0.5 hover:border-stone-200 hover:bg-white hover:shadow-sm'
                    } ${closed ? 'opacity-70' : ''}`}
                    style={{ animationDelay: `${i * 60}ms` }}
                  >
                    <span
                      className={`absolute left-0 top-1/2 w-1 -translate-y-1/2 rounded-r-full bg-[#1F4E2E] transition-all duration-300 ${
                        isActive ? 'h-8 opacity-100' : 'h-0 opacity-0'
                      }`}
                    />
                    <span
                      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 ${meta.chip}`}
                    >
                      <VarIcon className="h-4 w-4" />
                      {!closed && (
                        <span
                          className={`al-pulse-dot absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                            a.severity === 'critica' ? 'bg-[#C85A53]' : 'bg-[#D9822B]'
                          }`}
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-xs font-bold text-[#1A261E]">{a.title}</strong>
                      <span className="mt-0.5 block font-mono text-[10px] font-bold text-stone-500">
                        {a.hive} · {meta.label}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <strong className="text-xs font-extrabold tabular-nums text-[#1A261E]">{a.value}</strong>
                      <SevBadge severity={a.severity} closed={closed} />
                    </span>
                  </button>
                );
              })}
            </div>

            <DetailPanel
              key={selected.id}
              alert={selected}
              closed={isClosed(selected)}
              index={selectedIndex}
              count={visible.length}
              onPrev={() => go(-1)}
              onNext={() => go(1)}
              onResolve={() => setResolved((v) => (v.includes(selected.id) ? v : [...v, selected.id]))}
            />
          </div>
        ) : (
          <div className="al-anim al-fade-up flex flex-col items-center gap-2 px-6 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF3EC] text-[#2E7D4F]">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <strong className="text-sm text-[#1A261E]">Todo dentro de rango</strong>
            <p className="text-xs text-stone-500">No hay eventos con este filtro.</p>
          </div>
        )}
      </section>

      {/* 5 · Mapa colmenas × variables */}
      <section
        className="al-anim al-fade-up rounded-3xl border border-stone-100 bg-white p-4 shadow-sm"
        style={{ animationDelay: '680ms' }}
      >
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#1A261E]">Estado por colmena</h2>
            <p className="text-[11px] text-stone-500">Toca una celda con alerta para abrir su detalle.</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-stone-500">
            {(
              [
                ['ok', 'En rango'],
                ['warn', 'Advertencia'],
                ['crit', 'Crítica'],
              ] as [ZoneLevel, string][]
            ).map(([l, t]) => (
              <span key={l} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: ZONE_COLOR[l] }} /> {t}
              </span>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[520px]">
            <div className="grid grid-cols-[minmax(150px,1.4fr)_repeat(5,1fr)] items-center gap-2 px-2 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-stone-400">
              <span>Colmena</span>
              {VAR_KEYS.map((k) => {
                const ColIcon = VARS[k].icon;
                return (
                  <span key={k} className="flex items-center justify-center gap-1">
                    <ColIcon className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">{VARS[k].label}</span>
                  </span>
                );
              })}
            </div>
            {READINGS.map((r, ri) => (
              <div
                key={r.hive}
                className="al-anim al-fade-up grid grid-cols-[minmax(150px,1.4fr)_repeat(5,1fr)] items-center gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-[#FAF9F5]"
                style={{ animationDelay: `${720 + ri * 60}ms` }}
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold text-[#1A261E]">{r.hive}</div>
                  <div className="truncate text-[11px] text-stone-500">{r.name}</div>
                </div>
                {VAR_KEYS.map((k) => {
                  const level = worstFor(k, r.hive);
                  const hasAny = all.some((a) => a.hive === r.hive && a.variable === k);
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={!hasAny}
                      onClick={() => pickCell(r.hive, k)}
                      title={`${VARS[k].label} · ${level === 'ok' ? 'en rango' : level === 'warn' ? 'advertencia' : 'crítica'}`}
                      className={`mx-auto flex h-9 w-9 items-center justify-center rounded-xl text-white transition-all duration-300 ${
                        hasAny ? 'hover:scale-110 hover:shadow-md active:scale-95' : 'cursor-default'
                      } ${level === 'crit' ? 'al-pulse-soft' : ''}`}
                      style={{ background: ZONE_COLOR[level], opacity: level === 'ok' ? 0.75 : 1 }}
                    >
                      {level === 'ok' ? <Check className="h-4 w-4" /> : <span className="text-sm font-extrabold">!</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════════════
   7 · ANIMACIONES
   ═════════════════════════════════════════════════════════════════════ */

const CSS = `
@keyframes al-fade-up { from { opacity:0; transform: translateY(14px) scale(.985); } to { opacity:1; transform:none; } }
@keyframes al-slide-in { from { opacity:0; transform: translateX(-14px); } to { opacity:1; transform:none; } }
@keyframes al-fade { from { opacity:0; } to { opacity:1; } }
@keyframes al-draw { from { stroke-dashoffset:1; } to { stroke-dashoffset:0; } }
@keyframes al-pulse { 0%,100% { transform: scale(1); opacity:1; } 50% { transform: scale(1.7); opacity:.35; } }
@keyframes al-pulse-soft { 0%,100% { box-shadow: 0 0 0 0 rgba(217,114,108,.5); } 50% { box-shadow: 0 0 0 7px rgba(217,114,108,0); } }
@keyframes al-pop { 0% { transform: scale(0) rotate(-30deg); } 70% { transform: scale(1.25) rotate(6deg); } 100% { transform: scale(1) rotate(0); } }
@keyframes al-ping { 75%,100% { transform: scale(2.2); opacity:0; } }
@keyframes al-grow-x { from { transform: scaleX(0); } to { transform: scaleX(1); } }

.al-fade-up { animation: al-fade-up .6s cubic-bezier(.22,1,.36,1) both; }
.al-slide-in { animation: al-slide-in .5s cubic-bezier(.22,1,.36,1) both; }
.al-fade { animation: al-fade .8s ease both; }
.al-grow-x { animation: al-grow-x .8s cubic-bezier(.22,1,.36,1) both; }
.al-draw { stroke-dasharray: 1; stroke-dashoffset: 1; animation: al-draw 1.3s cubic-bezier(.22,1,.36,1) .15s forwards; }
.al-pulse-dot { transform-origin: center; transform-box: fill-box; animation: al-pulse 1.8s ease-in-out infinite; }
.al-pulse-soft { animation: al-pulse-soft 2s ease-in-out infinite; }
.al-pop { animation: al-pop .45s cubic-bezier(.22,1,.36,1) both; }
.al-ping { animation: al-ping 1.8s cubic-bezier(0,0,.2,1) infinite; }

@media (prefers-reduced-motion: reduce) {
  .al-anim, .al-pulse-dot, .al-pulse-soft, .al-pop, .al-ping { animation: none !important; }
  .al-draw { stroke-dashoffset: 0 !important; }
}
`;