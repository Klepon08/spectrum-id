import type { ReactNode } from 'react';

export type KpiTone = 'default' | 'accent' | 'success' | 'warning' | 'danger';
export type KpiVariant = 'plain' | 'panel';

export interface KpiMetricProps {
  label: string;
  value: string | number;
  unit?: string;
  sublabel?: string;
  tone?: KpiTone;
  variant?: KpiVariant;
  badge?: ReactNode;
  className?: string;
}

const VALUE_TONE_CLASSES: Record<KpiTone, string> = {
  default: 'text-ink',
  accent: 'text-accent',
  success: 'text-status-success-ink',
  warning: 'text-status-warning-ink',
  danger: 'text-status-danger-ink',
};

export function KpiMetric({
  label,
  value,
  unit,
  sublabel,
  tone = 'default',
  variant = 'panel',
  badge,
  className = '',
}: KpiMetricProps) {
  const containerClass =
    variant === 'panel'
      ? 'rounded-xl border border-border bg-surface-subtle px-3.5 py-3'
      : 'py-1';

  return (
    <div className={`min-w-0 ${containerClass} ${className}`.trim()}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        {badge && <div className="shrink-0">{badge}</div>}
      </div>

      <p className="rf-num mt-1 flex flex-wrap items-baseline gap-1">
        <span
          className={`text-lg leading-tight font-semibold tracking-tight sm:text-xl ${VALUE_TONE_CLASSES[tone]}`}
        >
          {value}
        </span>
        {unit && <span className="text-xs font-medium text-ink-muted">{unit}</span>}
      </p>

      {sublabel && (
        <p className="mt-1 text-xs leading-snug text-ink-muted">{sublabel}</p>
      )}
    </div>
  );
}
