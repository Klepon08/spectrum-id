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
    'border border-white/25 bg-accent-fill text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_6px_rgba(0,98,214,0.28),0_10px_20px_-8px_rgba(0,98,214,0.45)] hover:bg-accent-fill-hover active:bg-accent-fill-active disabled:border-transparent disabled:bg-disabled-bg disabled:text-disabled-ink disabled:shadow-none',
  secondary:
    'surface-control text-ink hover:bg-white/95 dark:hover:bg-white/[0.16] active:opacity-90 disabled:border-transparent disabled:bg-disabled-bg disabled:text-disabled-ink disabled:shadow-none',
  ghost:
    'border border-transparent bg-transparent text-ink-muted hover:bg-white/50 hover:text-ink active:bg-white/70 dark:hover:bg-white/10 dark:active:bg-white/15 disabled:bg-transparent disabled:text-disabled-ink',
  danger:
    'border border-white/20 bg-red-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_8px_rgba(220,38,38,0.28)] hover:bg-red-700 active:bg-red-800 disabled:border-transparent disabled:bg-disabled-bg disabled:text-disabled-ink disabled:shadow-none',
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
      className={`inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-[background-color,border-color,transform,box-shadow] duration-150 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:active:scale-100 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
