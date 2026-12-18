'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Sprout,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { HIVES, type InspectionRecord } from './types';
import { StatusBadge, SurfaceCard } from './ui';

const ACTIVE_HIVE_CODES = ['SM-001', 'SM-002', 'SM-003'] as const;

const TONES = {
  blue: { grad: 'from-[#2F5F94] to-[#68A2D6]', dot: 'bg-[#2F5F94]' },
  green: { grad: 'from-[#1F4E2E] to-[#3F9462]', dot: 'bg-[#2E7D4F]' },
  orange: { grad: 'from-[#BF6C18] to-[#E7A552]', dot: 'bg-[#D9822B]' },
  red: { grad: 'from-[#963838] to-[#DB746E]', dot: 'bg-[#C85A53]' },
} as const;
type Tone = keyof typeof TONES;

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

function useMounted(delay = 80) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setMounted(true), delay);
    return () => window.clearTimeout(id);
  }, [delay]);

  return mounted;
}

function Ring({
  pct,
  size = 64,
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
  tone,
  icon: Icon,
  valueText,
  numericTarget,
  label,
  badge,
  pct,
  index,
}: {
  tone: Tone;
  icon: LucideIcon;
  valueText?: string;
  numericTarget?: number;
  label: string;
  badge: string;
  pct: number;
  index: number;
}) {
  const counted = useCountUp(numericTarget ?? 0);
  const styleTone = TONES[tone];

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${styleTone.grad} px-5 py-4 text-white shadow-[0_8px_24px_-12px_rgba(0,0,0,.35)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_32px_-14px_rgba(0,0,0,.45)]`}
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <div className="relative flex items-center gap-3.5">
        <Ring pct={pct} delay={200 + index * 80}>
          <Icon className="h-5 w-5 transition-transform duration-300 group-hover:scale-110" />
        </Ring>
        <div className="min-w-0">
          <div className="truncate text-2xl font-extrabold leading-none tabular-nums">
            {valueText ?? counted}
          </div>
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

export function InspectionsView() {
  const [showForm, setShowForm] = useState(false);
  const [records, setRecords] = useState<InspectionRecord[]>([]);
  const [saved, setSaved] = useState(false);
  const [hiveFilter, setHiveFilter] = useState<'todas' | (typeof ACTIVE_HIVE_CODES)[number]>('todas');

  const availableHives = useMemo(() => {
    const matched = HIVES.filter((h) =>
      ACTIVE_HIVE_CODES.includes(h.code as (typeof ACTIVE_HIVE_CODES)[number])
    );
    if (matched.length === ACTIVE_HIVE_CODES.length) return matched;
    return [
      { code: 'SM-001', name: 'Colmena Piloto Norte' },
      { code: 'SM-002', name: 'Colmena Piloto Centro' },
      { code: 'SM-003', name: 'Colmena Piloto Sur' },
    ];
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('smarthive-inspections');
      if (stored) {
        const parsed = JSON.parse(stored) as InspectionRecord[];
        const validSet = new Set<string>(ACTIVE_HIVE_CODES);
        const filtered = parsed.filter((r) => validSet.has(r.hive));
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setRecords(filtered);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const persistRecords = (next: InspectionRecord[]) => {
    setRecords(next);
    try {
      localStorage.setItem('smarthive-inspections', JSON.stringify(next));
    } catch {
      setSaved(false);
    }
  };

  const submitInspection = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const chosenHive = String(form.get('hive') || '');
    if (!ACTIVE_HIVE_CODES.includes(chosenHive as (typeof ACTIVE_HIVE_CODES)[number])) {
      return;
    }

    const record: InspectionRecord = {
      id: `INS-${Date.now().toString().slice(-5)}`,
      hive: chosenHive,
      kind: String(form.get('kind') || 'Revisión de cría / puesta'),
      date: String(form.get('date') || ''),
      responsible: String(form.get('responsible') || 'Apicultor'),
      status: (form.get('status') as InspectionRecord['status']) || 'Finalizada',
      notes: String(form.get('notes') || '').trim(),
    };
    persistRecords([record, ...records]);
    setSaved(true);
    event.currentTarget.reset();
    setShowForm(false);
  };

  const toggleStatus = (id: string) => {
    const next = records.map((r) =>
      r.id === id
        ? { ...r, status: (r.status === 'Finalizada' ? 'Pendiente' : 'Finalizada') as InspectionRecord['status'] }
        : r
    );
    persistRecords(next);
  };

  const removeInspection = (id: string) => {
    persistRecords(records.filter((r) => r.id !== id));
  };

  const visibleRecords = useMemo(
    () => (hiveFilter === 'todas' ? records : records.filter((r) => r.hive === hiveFilter)),
    [records, hiveFilter]
  );

  const pendingCount = records.filter((r) => r.status !== 'Finalizada').length;
  const completedCount = records.length - pendingCount;
  const completedPct = records.length ? Math.round((completedCount / records.length) * 100) : 100;
  const pendingPct = records.length ? Math.round((pendingCount / records.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            className="text-[18px] font-bold tracking-wide text-[#1A261E] sm:text-[20px]"
            style={{ fontFamily: "'LemonMilk', sans-serif" }}
          >
            Inspecciones
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Registro manual del apicultor cruzado con eventos térmicos y limpieza de sensores.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm((v) => !v);
            setSaved(false);
          }}
          className="inline-flex w-fit items-center gap-2 rounded-full bg-[#1F4E2E] px-4 py-2 text-xs font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#256338] active:scale-95"
        >
          <Plus className="h-4 w-4" /> Nueva inspección
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={submitInspection}
          className="rounded-2xl border border-[#CFE6D8] bg-white p-4 shadow-sm"
        >
          <div className="mb-3 flex items-center justify-between">
            <strong className="text-xs font-bold text-[#1A261E]">Registrar visita</strong>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-full p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select
              name="hive"
              required
              defaultValue=""
              className="h-9 rounded-full border border-stone-200 bg-[#FAF9F5] px-3.5 text-xs focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
            >
              <option value="" disabled>
                Colmena (3 activas)
              </option>
              {availableHives.map((h) => (
                <option key={h.code} value={h.code}>
                  {h.code}
                </option>
              ))}
            </select>
            <select
              name="kind"
              className="h-9 rounded-full border border-stone-200 bg-[#FAF9F5] px-3.5 text-xs focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
            >
              <option>Revisión de cría / puesta</option>
              <option>Limpieza propóleo en SHT31</option>
              <option>Control sanitario</option>
              <option>Cosecha / reservas</option>
            </select>
            <select
              name="status"
              defaultValue="Finalizada"
              className="h-9 rounded-full border border-stone-200 bg-[#FAF9F5] px-3.5 text-xs focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
            >
              <option value="Finalizada">Finalizada</option>
              <option value="Pendiente">Pendiente</option>
            </select>
            <input
              name="date"
              type="date"
              required
              defaultValue={new Date().toISOString().slice(0, 10)}
              className="h-9 rounded-full border border-stone-200 bg-[#FAF9F5] px-3.5 text-xs focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
            />
            <input
              name="responsible"
              required
              placeholder="Responsable"
              className="h-9 rounded-full border border-stone-200 bg-[#FAF9F5] px-3.5 text-xs focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              name="notes"
              required
              placeholder="Hallazgos en postura, reservas o presencia de propóleo/cera en sensores..."
              className="h-9 flex-1 rounded-full border border-stone-200 bg-[#FAF9F5] px-4 text-xs focus:border-[#1F4E2E] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#1F4E2E] px-5 text-xs font-bold text-white shadow-sm transition hover:bg-[#256338]"
            >
              <Check className="h-3.5 w-3.5" /> Guardar
            </button>
          </div>
        </form>
      )}

      {saved && (
        <div className="flex items-center gap-2 rounded-full bg-[#E3F1E8] px-4 py-2 text-xs font-semibold text-[#1F5E38]">
          <CheckCircle2 className="h-4 w-4" /> Inspección guardada en este dispositivo.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GradientKpi
          tone="blue"
          icon={ClipboardCheck}
          numericTarget={records.length}
          label="Visitas registradas"
          badge="Bitácora"
          pct={completedPct}
          index={0}
        />
        <GradientKpi
          tone="green"
          icon={CalendarDays}
          valueText={records[0]?.date || '15/12/2026'}
          label="Última visita"
          badge="Santa Marta"
          pct={100}
          index={1}
        />
        <GradientKpi
          tone="orange"
          icon={AlertTriangle}
          numericTarget={pendingCount}
          label="Pendientes"
          badge="Seguimiento"
          pct={pendingPct}
          index={2}
        />
        <GradientKpi
          tone="red"
          icon={Sprout}
          valueText="3"
          label="Colmenas activas"
          badge="Piloto"
          pct={100}
          index={3}
        />
      </div>

      <SurfaceCard
        title="Historial de inspecciones"
        subtitle="Registros recientes en campo (SM-001, SM-002 y SM-003)."
        icon={ClipboardCheck}
      >
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {(['todas', ...ACTIVE_HIVE_CODES] as const).map((code) => {
            const active = hiveFilter === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setHiveFilter(code)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-[#1F4E2E] text-white'
                    : 'bg-[#F3F1EA] text-stone-600 hover:text-[#1A261E]'
                }`}
              >
                {code === 'todas' ? 'Todas (3)' : code}
              </button>
            );
          })}
        </div>

        {visibleRecords.length > 0 ? (
          <div className="space-y-2">
            {visibleRecords.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF9F5] px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="font-bold text-[#1A261E]">
                      {r.hive} · {r.kind}
                    </strong>
                    <StatusBadge value={r.status} />
                    <span className="text-[11px] text-stone-500">· {r.responsible}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-stone-600">{r.notes}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[11px] text-stone-400">{r.date}</span>
                  <button
                    type="button"
                    onClick={() => toggleStatus(r.id)}
                    className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-stone-600 transition hover:border-[#1F4E2E] hover:text-[#1F4E2E]"
                  >
                    {r.status === 'Finalizada' ? 'Reabrir' : 'Cerrar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeInspection(r.id)}
                    className="rounded-full p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-[#C85A53]"
                    aria-label="Eliminar inspección"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 bg-[#FAF9F5]/70 py-8 text-center">
            <ClipboardCheck className="mb-1.5 h-6 w-6 text-stone-400" />
            <strong className="text-xs font-bold text-[#1A261E]">Sin visitas registradas aún</strong>
            <span className="text-[11px] text-stone-500">
              Usa &ldquo;Nueva inspección&rdquo; para documentar hallazgos en campo.
            </span>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
}