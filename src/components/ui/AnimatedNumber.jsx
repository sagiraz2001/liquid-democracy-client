import { useEffect, useRef, useState } from 'react'
import { useAnimate } from 'framer-motion'
import { TRANSITIONS } from '../../motion/tokens.js'

/**
 * A whole number that counts from its previous value to the new one. The first value appears at once.
 * useAnimate follows MotionConfig (no counting with reduced motion) and stops when the component is removed.
 */
export default function AnimatedNumber({ value }) {
  const [shown, setShown] = useState(value)
  const current = useRef(value)
  const [, animate] = useAnimate()

  useEffect(() => {
    if (current.current === value) return undefined
    const animation = animate(current.current, value, {
      ...TRANSITIONS.number,
      onUpdate: (latest) => {
        current.current = latest
        setShown(Math.round(latest))
      },
    })
    return () => animation.stop()
  }, [value, animate])

  return <span className="tabular-nums">{shown}</span>
}
