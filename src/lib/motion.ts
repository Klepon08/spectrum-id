import type { Transition, Variants } from 'motion/react';

export const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;
export const EASE_EXIT = [0.4, 0, 1, 1] as const;

export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 350,
  damping: 32,
  mass: 0.85,
};

export const SPRING_GENTLE: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 30,
  mass: 0.9,
};

export const SPRING_MICRO: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 30,
  mass: 0.65,
};

export const TRANSITION_BACKDROP: Transition = {
  duration: 0.22,
  ease: EASE_SMOOTH,
};

export function createHorizontalSlideVariants(
  reducedMotion: boolean,
): Variants {
  if (reducedMotion) {
    return {
      enter: { x: 0, opacity: 1 },
      center: { x: 0, opacity: 1, transition: { duration: 0.01 } },
      exit: { x: 0, opacity: 1, transition: { duration: 0.01 } },
    };
  }

  // M3 Spatial + Depth cue: crisp full-viewport slide with subtle scale separation on Z-axis.
  const spatialSlide: Transition = {
    type: 'spring',
    stiffness: 360,
    damping: 36,
    mass: 0.76,
  };

  return {
    enter: (direction: number) => ({
      x: direction >= 0 ? '100%' : '-100%',
      scale: 0.985,
      opacity: 0.94,
    }),
    center: {
      x: '0%',
      scale: 1,
      opacity: 1,
      transition: spatialSlide,
    },
    exit: (direction: number) => ({
      x: direction >= 0 ? '-100%' : '100%',
      scale: 0.98,
      opacity: 0.9,
      transition: spatialSlide,
    }),
  };
}

export const PANEL_MOTION = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_SMOOTH },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.15, ease: EASE_EXIT },
  },
} as const;

export const INSPECTOR_MOTION = {
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.26, ease: EASE_SMOOTH },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.13, ease: EASE_EXIT },
  },
} as const;

export const DIALOG_MOTION = {
  initial: { opacity: 0, y: 14, scale: 0.95 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: SPRING_SNAPPY,
  },
  exit: {
    opacity: 0,
    y: 8,
    scale: 0.97,
    transition: { duration: 0.14, ease: EASE_EXIT },
  },
} as const;

export const COMMAND_PALETTE_MOTION = {
  initial: { opacity: 0, y: -12, scale: 0.95 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: SPRING_SNAPPY,
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.97,
    transition: { duration: 0.13, ease: EASE_EXIT },
  },
} as const;

export const POPOVER_MOTION = {
  initial: { opacity: 0, y: -6, scale: 0.97 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: SPRING_SNAPPY,
  },
  exit: {
    opacity: 0,
    y: -4,
    scale: 0.98,
    transition: { duration: 0.13, ease: EASE_EXIT },
  },
} as const;
