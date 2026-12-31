import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TRANSITIONS } from '../../motion/tokens.js'
import { cn } from '../../utils/cn.js'
import AnimatedNumber from '../ui/AnimatedNumber.jsx'

const RADIUS = 80
const RING_WIDTH = 24
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
const GAP = 3
const MIN_LENGTH = 4 // One vote out of a thousand is still visible.

/**
 * Where each slice starts and how long it is, along the ring. An empty slice has length 0 and stays
 * on the page, so it can grow later. With no votes, or no voters at all, the third slice is the whole ring.
 */
export function getArcs({ rows, eligibleVoters }) {
  const shares = rows.map(({ key, count }) => (eligibleVoters > 0 ? count / eligibleVoters : Number(key === 'NOT_COUNTED')))
  const visible = shares.filter((share) => share > 0).length
  const gap = visible > 1 ? GAP : 0
  const available = CIRCUMFERENCE - gap * visible
  const lengths = shares.map((share) => (share > 0 ? Math.max(MIN_LENGTH, share * available) : 0))
  // What the smallest slices received beyond their share comes from the largest one.
  const extra = lengths.reduce((sum, length) => sum + length, 0) - available
  lengths[lengths.indexOf(Math.max(...lengths))] -= extra

  let start = gap / 2
  return rows.map(({ key }, index) => {
    const arc = { key, length: lengths[index], start }
    if (lengths[index] > 0) start += lengths[index] + gap
    return arc
  })
}

/** The middle of the ring: everyone together, or the highlighted slice. */
function Readout({ results, highlighted }) {
  const row = results.rows.find(({ key }) => key === highlighted)
  return (
    <AnimatePresence initial={false}>
      <motion.div
        key={highlighted ?? 'all'}
        className="absolute inset-0 grid content-center justify-items-center text-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={TRANSITIONS.readout}
      >
        {row ? (
          <>
            <span className="flex items-center gap-1.5 text-sm font-medium">
              <span aria-hidden="true" className={cn('size-2.5 rounded-full', row.dot)} />
              {row.label}
            </span>
            <span className="text-3xl leading-tight font-semibold"><AnimatedNumber value={row.count} /></span>
            <span className="text-xs text-ink-muted"><AnimatedNumber value={row.percent} />% מעובדי AirFlow</span>
          </>
        ) : (
          <>
            {/* Left to right, or the browser would show "20 / 7". */}
            <span dir="ltr" className="text-2xl leading-tight font-semibold">
              <AnimatedNumber value={results.counted} /> / <AnimatedNumber value={results.eligibleVoters} />
            </span>
            <span className="text-sm text-ink-muted"><AnimatedNumber value={results.participation} />% הצביעו</span>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  )
}

/**
 * The results as a ring: For, Against and not counted. The same circles stay on the page, so new results
 * move each slice from where it was. `getHighlightProps(key)` connects a slice to its row in the table.
 */
export default function ResultsDonutChart({ results, highlighted, getHighlightProps }) {
  const hasDrawn = useRef(false)
  useEffect(() => {
    hasDrawn.current = true
  }, [])
  const arcs = getArcs(results)
  const moveTransition = hasDrawn.current ? TRANSITIONS.morph : TRANSITIONS.draw

  return (
    <div className="relative mx-auto size-52 shrink-0">
      <svg viewBox="0 0 200 200" role="group" aria-label="תרשים תוצאות ההצבעה" className="size-full -rotate-90">
        <circle cx="100" cy="100" r={RADIUS} fill="none" strokeWidth={RING_WIDTH} className="stroke-ink/4" />
        {results.rows.map(({ key, label, count, percent, stroke }, index) => {
          const { length, start } = arcs[index]
          return (
            <motion.circle
              key={key}
              data-slice={key}
              cx="100" cy="100" r={RADIUS} fill="none"
              role="img"
              aria-label={`${label}: ${count} עובדי AirFlow, ${percent}%`}
              tabIndex={length > 0 ? 0 : undefined}
              className={cn('cursor-pointer outline-none', stroke)}
              initial={{ strokeDasharray: `0 ${CIRCUMFERENCE}`, strokeDashoffset: 0, strokeWidth: RING_WIDTH, opacity: 1 }}
              animate={{
                strokeDasharray: `${length} ${CIRCUMFERENCE}`,
                strokeDashoffset: -start,
                strokeWidth: highlighted === key ? RING_WIDTH + 4 : RING_WIDTH,
                opacity: highlighted && highlighted !== key ? 0.42 : 1,
              }}
              transition={{ ...TRANSITIONS.select, strokeDasharray: moveTransition, strokeDashoffset: moveTransition }}
              {...getHighlightProps(key)}
            />
          )
        })}
      </svg>
      <motion.div
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={TRANSITIONS.center}
      >
        <Readout results={results} highlighted={highlighted} />
      </motion.div>
    </div>
  )
}
