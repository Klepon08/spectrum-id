import type { ButtonHTMLAttributes, Ref } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'border border-transparent bg-accent-fill text-white hover:bg-accent-fill-hover active:bg-accent-fill-active disabled:border-border disabled:bg-disabled-bg disabled:text-disabled-ink',
  secondary:
    'border border-border-strong bg-surface text-ink hover:bg-surface-subtle active:border-border-control active:bg-canvas disabled:border-border disabled:bg-disabled-bg disabled:text-disabled-ink',
  ghost:
    'border border-transparent bg-transparent text-ink-muted hover:bg-black/5 hover:text-ink active:bg-black/10 dark:hover:bg-white/10 dark:active:bg-white/15 disabled:bg-transparent disabled:text-disabled-ink',
  danger:
    'border border-transparent bg-red-600 text-white hover:bg-red-700 active:bg-red-800 disabled:border-border disabled:bg-disabled-bg disabled:text-disabled-ink',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-[34px] gap-1.5 rounded-xl px-3 py-1.5 text-xs',
  md: 'min-h-[44px] sm:min-h-[40px] gap-2 rounded-xl px-4 py-2 text-sm',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  type = 'button',
  className = '',
  ref,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
