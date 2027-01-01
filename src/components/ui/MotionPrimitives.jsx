import { AnimatePresence, motion } from 'framer-motion'
import { EASE_FLUID, TRANSITIONS, getStaggerDelay } from '../../motion/tokens.js'
import { cn } from '../../utils/cn.js'

/** A page enters: a fade and 6 pixels up. Give it a unique `key` per page. `instant` skips the entrance. */
export function PageTransition({ children, className, instant = false }) {
  return (
    <motion.div
      className={className}
      initial={instant ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={TRANSITIONS.page}
    >
      {children}
    </motion.div>
  )
}

/** Swaps the login and register forms. Fixed durations, so the two forms never overlap. */
export function FormTransition({ children }) {
  return (
    <motion.div
      className="will-change-[transform,opacity]"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: EASE_FLUID } }}
      exit={{ opacity: 0, transition: { duration: 0.09, ease: 'easeIn' } }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Opens and closes a whole extra part: a field the user asked for, or the verdict when a voting ends.
 * This is the only animated height in the app; messages use the reserved space of FieldMessage instead.
 */
export function SmoothCollapse({ open, children }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        // The small side padding keeps focus rings from being clipped by overflow-hidden.
        <motion.div
          className="-mx-1 overflow-hidden px-1 will-change-[transform,opacity]"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={TRANSITIONS.panel}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** One card out of several that enter one after another. `index` is its place, from 0. */
export function StaggerItem({ index, children, className }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...TRANSITIONS.page, delay: getStaggerDelay(index) }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Cross-fades from one state to the next when `id` changes. The two share one grid cell, so the new one
 * is in place from the start. `y` is how far the new one slides, in pixels. Without `animateFirst`, the first
 * state and every motion component inside it appear at once.
 */
export function CrossFade({ id, y = 0, animateFirst = false, transition = TRANSITIONS.status, className, children }) {
  return (
    <div className={cn('grid', className)}>
      <AnimatePresence initial={animateFirst}>
        <motion.div
          key={id}
          className="col-start-1 row-start-1 min-w-0"
          initial={{ opacity: 0, y }}
          animate={{ opacity: 1, y: 0 }}
          // The old state must not be clickable while it fades away.
          exit={{ opacity: 0, pointerEvents: 'none' }}
          transition={transition}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
