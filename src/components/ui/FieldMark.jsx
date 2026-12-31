import { AnimatePresence, motion } from 'framer-motion'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { TRANSITIONS } from '../../motion/tokens.js'

const MARKS = {
  valid: { Icon: CircleCheck, label: 'תקין', color: 'text-emerald' },
  invalid: { Icon: CircleAlert, label: 'שגיאה', color: 'text-crimson' },
}

/**
 * Small icon inside a field. `status`: 'valid', 'invalid' or '' for none.
 * Its place is always reserved, so the text beside it never shifts.
 */
export default function FieldMark({ status }) {
  const mark = MARKS[status]
  return (
    <span className="grid size-4.5 shrink-0 place-items-center">
      <AnimatePresence mode="wait" initial={false}>
        {mark && (
          <motion.span
            key={status}
            role="img"
            aria-label={mark.label}
            className={mark.color}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.07 } }}
            transition={TRANSITIONS.press}
          >
            <mark.Icon aria-hidden="true" className="size-4.5" />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
