import { useEffect, useRef, useState } from 'react'
import { useAnimate } from 'framer-motion'
import { TRANSITIONS } from '../../motion/tokens.js'

/**
 * A whole number that counts from its previous value to the new one. The first value appears at once.
 * `transition` sets its pace.
 * useAnimate follows MotionConfig (no counting with reduced motion) and stops when the component is removed.
 */
export default function AnimatedNumber({ value, transition = TRANSITIONS.number }) {
  const [shown, setShown] = useState(value)
  const current = useRef(value)
  const [, animate] = useAnimate()

  useEffect(() => {
    if (current.current === value) return undefined
    let isReplaced = false
    const animation = animate(current.current, value, {
      ...transition,
      onUpdate: (latest) => {
        // With reduced motion the last value still arrives after stop(), and would stay on the screen.
        if (isReplaced) return
        current.current = latest
        setShown(Math.round(latest))
      },
    })
    return () => {
      isReplaced = true
      animation.stop()
    }
  }, [value, animate, transition])

  return <span className="tabular-nums">{shown}</span>
}
