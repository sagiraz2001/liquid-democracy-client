import { AnimatePresence, motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { cn } from '../../utils/cn.js'

/**
 * The line under a field. Its space is always reserved, so a message fades in without moving the
 * form. `className` can reserve more lines for narrow fields. An error replaces a success message.
 */
export default function FieldMessage({ id, error, success, className }) {
  const text = error || success
  return (
    <div className={cn('min-h-5 pt-0.5 text-[13px] leading-[17px]', className)}>
      <AnimatePresence mode="wait" initial={false}>
        {text && (
          <motion.p
            key={error ? 'error' : 'success'}
            id={id}
            className={error ? 'text-crimson-ink' : 'flex items-center gap-1 font-medium text-emerald-ink'}
            initial={{ opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.07 } }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
          >
            {!error && <Check aria-hidden="true" className="size-3.5" strokeWidth={2.5} />}
            {text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
