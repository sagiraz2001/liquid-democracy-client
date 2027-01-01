// Every duration and easing curve in the app. Nothing bounces: movement slows down and stops.

/** Things that enter, move or change size. */
export const EASE_FLUID = [0.22, 1, 0.36, 1]
/** Small answers to the pointer: hover, press, selection. */
export const EASE_MICRO = [0.4, 0, 0.2, 1]

/** Durations are in seconds. */
export const TRANSITIONS = {
  tap: { duration: 0.15, ease: EASE_MICRO },
  press: { duration: 0.16, ease: EASE_MICRO },
  select: { duration: 0.18, ease: EASE_MICRO },
  readout: { duration: 0.15, ease: EASE_MICRO },
  popover: { duration: 0.16, ease: EASE_FLUID },
  panel: { duration: 0.2, ease: EASE_FLUID }, // Status strips and messages inside the page
  page: { duration: 0.22, ease: EASE_FLUID },
  status: { duration: 0.24, ease: EASE_FLUID }, // A proposal that opens or closes
  center: { duration: 0.28, ease: EASE_FLUID },
  number: { duration: 0.35, ease: EASE_FLUID },
  bar: { duration: 0.4, ease: EASE_FLUID },
  morph: { duration: 0.45, ease: EASE_FLUID }, // The results chart moves to new results
  draw: { duration: 0.55, ease: EASE_FLUID }, // The results chart appears
}

/** How far a button goes down while it is pressed. */
export const PRESSED = { scale: 0.98 }

const STAGGER_STEP = 0.035
const STAGGER_LIMIT = 0.16

/** Seconds that card number `index` waits. The limit keeps a long list from appearing slowly. */
export function getStaggerDelay(index) {
  return Math.min(index * STAGGER_STEP, STAGGER_LIMIT)
}
