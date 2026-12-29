import { motion } from 'motion/react';
import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react';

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
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

const SLIDING_PILL_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  layoutId,
  size = 'md',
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

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-border bg-black/[0.035] p-1 dark:bg-white/[0.06] ${fullWidth ? 'flex w-full' : ''} ${className}`.trim()}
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
            role="tab"
            disabled={option.disabled}
            aria-selected={isSelected}
            aria-controls={option.controlsId}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => {
              if (!option.disabled) {
                onChange(option.value);
              }
            }}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`relative inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent disabled:cursor-not-allowed disabled:text-disabled-ink ${fullWidth ? 'flex-1' : ''} ${tabSizeClass} ${
              isSelected
                ? 'font-semibold text-ink'
                : 'text-ink-muted hover:text-ink active:text-ink'
            }`}
          >
            {isSelected && (
              <motion.span
                layoutId={pillLayoutId}
                transition={SLIDING_PILL_SPRING}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-lg border border-border-strong/70 bg-surface shadow-[0_1px_3px_rgba(0,0,0,0.08)] dark:border-white/15 dark:bg-surface-elevated dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_2px_6px_rgba(0,0,0,0.4)]"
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
