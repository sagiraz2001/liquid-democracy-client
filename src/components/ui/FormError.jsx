import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TRANSITIONS } from '../../motion/tokens.js'
import Alert from './Alert.jsx'

/** Server error of a whole form. Place it after the submit button, so the button never moves. */
export default function FormError({ message }) {
  const ref = useRef(null)

  useEffect(() => {
    if (message) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [message])

  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          ref={ref}
          className="scroll-mb-4 pt-4"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
          transition={TRANSITIONS.panel}
        >
          <Alert>{message}</Alert>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
