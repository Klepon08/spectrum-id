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

/* Borderless Liquid Glass pills with specular top rim and colored ambient shadow hint */
const VARIANT_CLASSES: Record<
  BadgeVariant,
  { pill: string; dot: string }
> = {
  neutral: {
    pill: 'bg-white/75 text-ink-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_-2px_rgba(13,19,32,0.12)] dark:bg-white/[0.08] dark:text-[#cbd5e1] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_8px_-2px_rgba(0,0,0,0.45)]',
    dot: '#64748b',
  },
  accent: {
    pill: 'bg-sky-500/[0.11] text-[#004da8] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(0,98,214,0.34)] dark:bg-sky-400/[0.16] dark:text-[#7dd3fc] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(56,189,248,0.42)]',
    dot: '#0a84ff',
  },
  success: {
    pill: 'bg-emerald-500/[0.11] text-[#065f46] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(5,150,105,0.34)] dark:bg-emerald-400/[0.16] dark:text-[#6ee7b7] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(16,185,129,0.42)]',
    dot: '#059669',
  },
  warning: {
    pill: 'bg-amber-500/[0.13] text-[#92400e] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(217,119,6,0.34)] dark:bg-amber-400/[0.16] dark:text-[#fcd34d] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(245,158,11,0.4)]',
    dot: '#d97706',
  },
  danger: {
    pill: 'bg-red-500/[0.11] text-[#991b1b] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(220,38,38,0.34)] dark:bg-red-400/[0.16] dark:text-[#fca5a5] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(248,113,113,0.42)]',
    dot: '#dc2626',
  },
  verified: {
    pill: 'bg-emerald-500/[0.11] text-[#065f46] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(5,150,105,0.34)] dark:bg-emerald-400/[0.16] dark:text-[#6ee7b7] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(16,185,129,0.42)]',
    dot: '#059669',
  },
  partial: {
    pill: 'bg-amber-500/[0.13] text-[#92400e] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(217,119,6,0.34)] dark:bg-amber-400/[0.16] dark:text-[#fcd34d] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(245,158,11,0.4)]',
    dot: '#d97706',
  },
  unverified: {
    pill: 'bg-white/75 text-ink-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_-2px_rgba(13,19,32,0.12)] dark:bg-white/[0.08] dark:text-[#cbd5e1] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_8px_-2px_rgba(0,0,0,0.45)]',
    dot: '#64748b',
  },
  historical: {
    pill: 'bg-violet-500/[0.11] text-[#5b21b6] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(124,58,237,0.34)] dark:bg-violet-400/[0.18] dark:text-[#c4b5fd] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(167,139,250,0.42)]',
    dot: '#7c3aed',
  },
  cellular: {
    pill: 'bg-sky-500/[0.11] text-[#075985] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(2,132,199,0.34)] dark:bg-sky-400/[0.16] dark:text-[#7dd3fc] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(56,189,248,0.42)]',
    dot: '#0284c7',
  },
  'class-license': {
    pill: 'bg-emerald-500/[0.11] text-[#065f46] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(5,150,105,0.34)] dark:bg-emerald-400/[0.16] dark:text-[#6ee7b7] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(16,185,129,0.42)]',
    dot: '#059669',
  },
  broadcast: {
    pill: 'bg-amber-500/[0.13] text-[#92400e] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(217,119,6,0.34)] dark:bg-amber-400/[0.16] dark:text-[#fcd34d] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(245,158,11,0.4)]',
    dot: '#d97706',
  },
  satellite: {
    pill: 'bg-violet-500/[0.11] text-[#5b21b6] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(124,58,237,0.34)] dark:bg-violet-400/[0.18] dark:text-[#c4b5fd] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(167,139,250,0.42)]',
    dot: '#7c3aed',
  },
  'aviation-maritime': {
    pill: 'bg-red-500/[0.11] text-[#991b1b] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_12px_-3px_rgba(220,38,38,0.34)] dark:bg-red-400/[0.16] dark:text-[#fca5a5] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_14px_-4px_rgba(248,113,113,0.42)]',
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
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] leading-none font-semibold tracking-[0.01em] whitespace-nowrap backdrop-blur-md ${styles.pill} ${mono ? 'rf-num' : ''} ${className}`.trim()}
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
