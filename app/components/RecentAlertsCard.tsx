'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { AlertCircle, ArrowRight, BatteryLow, Bell, Thermometer, WifiOff } from 'lucide-react';
import type { RecentAlert } from '@/types/telemetry';

interface RecentAlertsCardProps {
  alerts: RecentAlert[];
  viewAllHref?: string;
  /** Si se pasa, "Ver todas" es un botón (útil cuando la navegación es por estado). */
  onViewAll?: () => void;
}

const ALERT_ICONS: Record<string, LucideIcon> = {
  temperatura_alta: Thermometer,
  sin_comunicacion: WifiOff,
  bateria_baja: BatteryLow,
};

const SEVERITY = {
  critica: {
    label: 'Crítica',
    icon: 'bg-[#fff0eb] text-[#df554d]',
    pill: 'bg-[#fde7e5] text-[#b73c39]',
    ring: 'bg-[#df554d]/40',
  },
  advertencia: {
    label: 'Advertencia',
    icon: 'bg-[#fff6df] text-[#d99d1f]',
    pill: 'bg-[#fff1cf] text-[#936814]',
    ring: '',
  },
} as const;

const LINK_CLASS =
  'group/link inline-flex shrink-0 items-center gap-1 text-xs font-bold text-forest active:scale-95';

export function RecentAlertsCard({ alerts, viewAllHref = '/alertas', onViewAll }: RecentAlertsCardProps) {
  const viewAll = (
    <>
      <span className="group-hover/link:underline">Ver todas</span>
      <ArrowRight size={14} className="transition-transform duration-200 group-hover/link:translate-x-1" />
    </>
  );

  return (
    <section
      aria-labelledby="recent-alerts-title"
      className="group h-full rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-mint text-forest">
            <Bell size={17} className="origin-top group-hover:animate-wiggle" />
          </span>
          <h2 id="recent-alerts-title" className="font-lemon text-[15px] font-bold tracking-wide text-ink">
            ALERTAS RECIENTES
          </h2>
        </div>

        {onViewAll ? (
          <button type="button" onClick={onViewAll} className={LINK_CLASS}>
            {viewAll}
          </button>
        ) : (
          <Link href={viewAllHref} className={LINK_CLASS}>
            {viewAll}
          </Link>
        )}
      </div>

      {alerts.length === 0 ? (
        <div className="flex min-h-24 items-center justify-center gap-2 rounded-xl bg-mint/60 text-sm text-forest">
          <AlertCircle size={18} />
          <span>Sin alertas activas registradas.</span>
        </div>
      ) : (
        <ul className="flex flex-col gap-1">
          {alerts.map((alert, i) => {
            const Icon = ALERT_ICONS[alert.tipo] ?? AlertCircle;
            const sev = SEVERITY[alert.severidad === 'critica' ? 'critica' : 'advertencia'];
            return (
              <li
                key={alert.id}
                className="group/row flex animate-fade-up items-center gap-3 rounded-xl px-2 py-2.5 transition duration-200 hover:translate-x-1 hover:bg-stone-50"
                style={{ animationDelay: `${150 + i * 110}ms` }}
              >
                <span className="relative grid h-10 w-10 shrink-0 place-items-center">
                  {sev.ring && <span className={`absolute inset-0 animate-ping rounded-xl ${sev.ring}`} />}
                  <span
                    className={`relative grid h-10 w-10 place-items-center rounded-xl transition-transform duration-300 group-hover/row:scale-110 group-hover/row:-rotate-6 ${sev.icon}`}
                  >
                    <Icon size={20} />
                  </span>
                </span>

                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-sm font-bold text-ink">{alert.titulo}</strong>
                  <span className="block truncate text-xs text-stone-500">
                    {alert.colmenaCodigo} · {alert.detalleLectura}
                  </span>
                  <span className="block truncate text-[11px] text-stone-400">{alert.accionSugerida}</span>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <time className="whitespace-nowrap text-[11px] text-stone-400">{alert.haceCuanto}</time>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${sev.pill}`}>{sev.label}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}