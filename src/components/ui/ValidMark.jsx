import { AnimatePresence, motion } from 'framer-motion'
import { CircleCheck } from 'lucide-react'
import { springs } from './MotionPrimitives.jsx'

/** Small green check inside a field. It uses the field's free space, so nothing moves. */
export default function ValidMark({ show }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.span
          role="img"
          aria-label="תקין"
          className="shrink-0 text-emerald"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
          transition={springs.press}
        >
          <CircleCheck aria-hidden="true" className="size-4.5" />
        </motion.span>
      )}
    </AnimatePresence>
  )
}
