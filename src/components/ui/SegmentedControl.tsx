import { motion } from 'motion/react';
import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react';
import { SPRING_SNAPPY } from '../../lib/motion';

export interface SegmentedControlOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  controlsId?: string;
  tabId?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  layoutId?: string;
  semantics?: 'tabs' | 'group';
  size?: 'sm' | 'md';
  tone?: 'default' | 'dark';
  fullWidth?: boolean;
  className?: string;
}

const SLIDING_PILL_SPRING = SPRING_SNAPPY;

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  layoutId,
  semantics = 'tabs',
  size = 'md',
  tone = 'default',
  fullWidth = false,
  className = '',
}: SegmentedControlProps<T>) {
  const generatedId = useId();
  const pillLayoutId = layoutId ?? `segmented-pill-${generatedId}`;
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    const enabledIndexes = options
      .map((option, index) => (option.disabled ? -1 : index))
      .filter((index) => index !== -1);

    if (enabledIndexes.length === 0) {
      return;
    }

    const pos = enabledIndexes.indexOf(currentIndex);
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight') {
      nextIndex = enabledIndexes[(pos + 1) % enabledIndexes.length];
    } else if (event.key === 'ArrowLeft') {
      nextIndex =
        enabledIndexes[(pos - 1 + enabledIndexes.length) % enabledIndexes.length];
    } else if (event.key === 'Home') {
      nextIndex = enabledIndexes[0];
    } else if (event.key === 'End') {
      nextIndex = enabledIndexes[enabledIndexes.length - 1];
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    const nextOption = options[nextIndex];
    if (nextOption && !nextOption.disabled) {
      onChange(nextOption.value);
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  const tabSizeClass =
    size === 'sm'
      ? 'min-h-[44px] sm:min-h-[30px] px-3 py-1 text-xs'
      : 'min-h-[44px] sm:min-h-[34px] px-3.5 py-1.5 text-xs sm:text-sm';

  const isTabs = semantics === 'tabs';
  const isDarkTone = tone === 'dark';

  const trackClass = isDarkTone
    ? 'border border-white/12 bg-white/[0.06] shadow-[inset_0_1px_3px_rgba(0,0,0,0.35)]'
    : 'border border-white/60 bg-slate-900/[0.045] shadow-[inset_0_1px_3px_rgba(13,19,32,0.08)] dark:border-white/12 dark:bg-white/[0.06] dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)]';

  const pillClass = isDarkTone
    ? 'border border-white/22 bg-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_10px_rgba(0,0,0,0.38)]'
    : 'border border-white/95 bg-white/92 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_1px_3px_rgba(13,19,32,0.10),0_4px_12px_-4px_rgba(13,19,32,0.18)] dark:border-white/20 dark:bg-white/[0.14] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_rgba(0,0,0,0.48)]';

  const selectedTextClass = isDarkTone ? 'font-semibold text-[#f1f5f9]' : 'font-semibold text-ink';
  const idleTextClass = isDarkTone
    ? 'text-[#a8b6cb] hover:text-[#f1f5f9] active:text-white'
    : 'text-ink-muted hover:text-ink active:text-ink';

  return (
    <div
      role={isTabs ? 'tablist' : 'group'}
      aria-label={ariaLabel}
      className={`inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl p-1 ${trackClass} ${fullWidth ? 'flex w-full' : ''} ${className}`.trim()}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            id={option.tabId}
            type="button"
            role={isTabs ? 'tab' : undefined}
            disabled={option.disabled}
            aria-selected={isTabs ? isSelected : undefined}
            aria-pressed={isTabs ? undefined : isSelected}
            aria-controls={isTabs ? option.controlsId : undefined}
            tabIndex={isTabs ? (isSelected ? 0 : -1) : 0}
            onClick={() => {
              if (!option.disabled) {
                onChange(option.value);
              }
            }}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent disabled:cursor-not-allowed disabled:text-disabled-ink ${fullWidth ? 'flex-1' : ''} ${tabSizeClass} ${
              isSelected ? selectedTextClass : idleTextClass
            }`}
          >
            {isSelected && (
              <motion.span
                layoutId={pillLayoutId}
                transition={SLIDING_PILL_SPRING}
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 rounded-lg ${pillClass}`}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {option.icon}
              <span>{option.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
