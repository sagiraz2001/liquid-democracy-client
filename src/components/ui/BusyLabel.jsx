import { AnimatePresence, motion } from 'framer-motion'
import { LoaderCircle } from 'lucide-react'
import { TRANSITIONS } from '../../motion/tokens.js'
import { cn } from '../../utils/cn.js'

// A quick answer arrives before this, and then the text never flickers.
const DELAY = 0.1

/** The text of a button. While busy a spinner takes its place, and the button keeps its exact size and its name. */
export default function BusyLabel({ isBusy, children }) {
  return (
    <span className="grid place-items-center">
      <span className={cn('col-start-1 row-start-1 transition-opacity duration-160', isBusy && 'opacity-0 delay-100')}>{children}</span>
      <AnimatePresence>
        {isBusy && (
          <motion.span
            aria-hidden="true"
            className="col-start-1 row-start-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { ...TRANSITIONS.press, delay: DELAY } }}
            exit={{ opacity: 0, transition: TRANSITIONS.press }}
          >
            <LoaderCircle className="size-4.5 animate-spin motion-reduce:animate-none" />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
