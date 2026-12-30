import { AnimatePresence, motion } from 'framer-motion'

/** Shared springs. visualDuration is in seconds: everything settles within 180–280ms. */
export const springs = {
  press: { type: 'spring', visualDuration: 0.18, bounce: 0.2 },
  panel: { type: 'spring', visualDuration: 0.24, bounce: 0.14 },
  glide: { type: 'spring', visualDuration: 0.28, bounce: 0.1 },
}

/** Fades a page in. Give it a unique `key` per page. `instant` skips the entrance. */
export function PageTransition({ children, className, instant = false }) {
  return (
    <motion.div
      className={className}
      initial={instant ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0, transition: springs.glide }}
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
      animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: 'easeOut' } }}
      exit={{ opacity: 0, transition: { duration: 0.09, ease: 'easeIn' } }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Opens and closes a whole extra field after the user asked for it. This is the only animated
 * height in the app; messages use the reserved space of FieldMessage instead.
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
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.045 } },
}

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: springs.glide },
}

/** Children wrapped in StaggerItem enter one after another. */
export function StaggerContainer({ children, className }) {
  return (
    <motion.div className={className} variants={containerVariants} initial="hidden" animate="visible">
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className }) {
  return <motion.div className={className} variants={itemVariants}>{children}</motion.div>
}
