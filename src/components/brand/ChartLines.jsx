import { useEffect, useId, useRef } from 'react'
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring } from 'framer-motion'

const FOLLOW = { stiffness: 220, damping: 32 }

// The curved lines of the flight map
const MERIDIANS = [90, 200, 310, 420, 530].map((x) => `M${x} -60Q${x + (x - 310) * 0.45} 250 ${x} 560`)
const PARALLELS = [60, 150, 240, 330, 420].map((y) => `M-40 ${y}Q340 ${y + 46} 720 ${y}`)
const LINES = [...MERIDIANS, ...PARALLELS].join('')

/**
 * Background lines of the chart. Inside an <aside>, the lines near the pointer brighten softly:
 * a second copy of the same lines is painted with a radial gradient that follows the pointer.
 * It runs on motion values, so moving the mouse never re-renders React.
 */
export default function ChartLines() {
  const linesRef = useRef(null)
  const gradientRef = useRef(null)
  const gradientId = useId()
  const isReduced = useReducedMotion()
  const targetX = useMotionValue(340)
  const targetY = useMotionValue(250)
  const targetOpacity = useMotionValue(0)
  const cx = useSpring(targetX, FOLLOW)
  const cy = useSpring(targetY, FOLLOW)
  const opacity = useSpring(targetOpacity, FOLLOW)

  useMotionValueEvent(cx, 'change', (value) => gradientRef.current?.setAttribute('cx', value))
  useMotionValueEvent(cy, 'change', (value) => gradientRef.current?.setAttribute('cy', value))

  useEffect(() => {
    const lines = linesRef.current
    const panel = lines?.closest('aside')
    if (!panel || isReduced) return undefined

    function follow(event) {
      const matrix = lines.getScreenCTM?.()
      if (event.pointerType === 'touch' || !matrix) return
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
      targetX.set(point.x)
      targetY.set(point.y)
      targetOpacity.set(1)
    }
    const hide = () => targetOpacity.set(0)

    panel.addEventListener('pointermove', follow)
    panel.addEventListener('pointerleave', hide)
    return () => {
      panel.removeEventListener('pointermove', follow)
      panel.removeEventListener('pointerleave', hide)
    }
  }, [isReduced, targetX, targetY, targetOpacity])

  return (
    <g>
      <defs>
        <radialGradient ref={gradientRef} id={gradientId} gradientUnits="userSpaceOnUse" cx="340" cy="250" r="230">
          <stop offset="0" className="[stop-color:var(--color-sky-bright)]" stopOpacity="0.55" />
          <stop offset="1" className="[stop-color:var(--color-sky-bright)]" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path ref={linesRef} d={LINES} className="stroke-white" strokeOpacity="0.09" />
      <motion.path data-testid="chart-sheen" d={LINES} stroke={`url(#${gradientId})`} style={{ opacity }} />
    </g>
  )
}
