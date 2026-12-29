import type { ReactNode } from 'react';
import type { ServiceCategory, VerificationStatus } from '../../types/spectrum';

export type BadgeVariant =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'verified'
  | 'partial'
  | 'unverified'
  | 'historical'
  | ServiceCategory;

export interface BadgeProps {
  variant?: BadgeVariant;
  dot?: boolean;
  mono?: boolean;
  className?: string;
  title?: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<BadgeVariant, { container: string; dot: string }> =
  {
    neutral: {
      container:
        'border-border bg-[#f3f4f6] text-[#374151] dark:bg-[#252529] dark:text-[#d1d1d6]',
      dot: '#6e6e73',
    },
    accent: {
      container:
        'border-[#bfdbfe] bg-accent-soft text-accent-ink dark:border-[#3b82f6]/40',
      dot: '#0a84ff',
    },
    success: {
      container:
        'border-cat-iot-border bg-cat-iot-soft text-[#065f46] dark:text-[#6ee7b7]',
      dot: '#059669',
    },
    warning: {
      container:
        'border-cat-broadcast-border bg-cat-broadcast-soft text-[#92400e] dark:text-[#fcd34d]',
      dot: '#d97706',
    },
    danger: {
      container:
        'border-cat-aviation-border bg-cat-aviation-soft text-[#991b1b] dark:text-[#fca5a5]',
      dot: '#dc2626',
    },
    verified: {
      container:
        'border-cat-iot-border bg-cat-iot-soft text-[#065f46] dark:text-[#6ee7b7]',
      dot: '#059669',
    },
    partial: {
      container:
        'border-cat-broadcast-border bg-cat-broadcast-soft text-[#92400e] dark:text-[#fcd34d]',
      dot: '#d97706',
    },
    unverified: {
      container:
        'border-border bg-[#f3f4f6] text-[#374151] dark:bg-[#252529] dark:text-[#d1d1d6]',
      dot: '#6e6e73',
    },
    historical: {
      container:
        'border-cat-satellite-border bg-cat-satellite-soft text-[#5b21b6] dark:text-[#c4b5fd]',
      dot: '#7c3aed',
    },
    cellular: {
      container:
        'border-cat-cellular-border bg-cat-cellular-soft text-[#075985] dark:text-[#7dd3fc]',
      dot: '#0284c7',
    },
    'class-license': {
      container:
        'border-cat-iot-border bg-cat-iot-soft text-[#065f46] dark:text-[#6ee7b7]',
      dot: '#059669',
    },
    broadcast: {
      container:
        'border-cat-broadcast-border bg-cat-broadcast-soft text-[#92400e] dark:text-[#fcd34d]',
      dot: '#d97706',
    },
    satellite: {
      container:
        'border-cat-satellite-border bg-cat-satellite-soft text-[#5b21b6] dark:text-[#c4b5fd]',
      dot: '#7c3aed',
    },
    'aviation-maritime': {
      container:
        'border-cat-aviation-border bg-cat-aviation-soft text-[#991b1b] dark:text-[#fca5a5]',
      dot: '#dc2626',
    },
  };

const VERIFICATION_STATUS_MAP: Record<
  VerificationStatus,
  { variant: BadgeVariant; label: string }
> = {
  VERIFIED: { variant: 'verified', label: 'Terverifikasi' },
  PARTIALLY_VERIFIED: { variant: 'partial', label: 'Terverifikasi Sebagian' },
  UNVERIFIED: { variant: 'unverified', label: 'Belum Terverifikasi' },
  HISTORICAL: { variant: 'historical', label: 'Historis' },
};

export function Badge({
  variant = 'neutral',
  dot = false,
  mono = false,
  className = '',
  title,
  children,
}: BadgeProps) {
  const styles = VARIANT_CLASSES[variant];

  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] leading-tight font-medium whitespace-nowrap ${styles.container} ${mono ? 'rf-num' : ''} ${className}`.trim()}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: styles.dot }}
          aria-hidden="true"
        />
      )}
      <span>{children}</span>
    </span>
  );
}

export interface VerificationBadgeProps {
  status: VerificationStatus;
  className?: string;
  title?: string;
}

export function VerificationBadge({
  status,
  className = '',
  title,
}: VerificationBadgeProps) {
  const meta = VERIFICATION_STATUS_MAP[status];
  return (
    <Badge
      variant={meta.variant}
      dot
      className={className}
      title={title ?? meta.label}
    >
      {meta.label}
    </Badge>
  );
}
