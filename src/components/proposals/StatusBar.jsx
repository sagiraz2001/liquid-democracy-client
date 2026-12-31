import { useId, useState } from 'react'
import { motion } from 'framer-motion'
import { STATUSES } from '../../constants/proposals.js'
import { cn } from '../../utils/cn.js'
import { TRANSITIONS } from '../../motion/tokens.js'
import { CONTROL_CLASS, IDLE_CLASS, SOLID_CLASS } from '../ui/controlStyles.js'
import Tooltip from '../ui/Tooltip.jsx'

/**
 * How all the proposals divide between the statuses. The bar and the buttons under it
 * do the same: choose a status, or show everything again. `value` is '' when all are shown.
 */
export default function StatusBar({ counts, value, onChange }) {
  const [hovered, setHovered] = useState('')
  const labelId = useId()
  const highlighted = hovered || value
  const segments = STATUSES.filter(({ countKey }) => counts[countKey] > 0)
  const choices = [{ value: '', countKey: 'total', plural: 'הכול' }, ...STATUSES]

  return (
    <div>
      <p id={labelId} className="mb-2 text-sm font-medium">התפלגות הצעות</p>
      <motion.div
        role="group"
        aria-labelledby={labelId}
        className="flex h-6 origin-right gap-1 overflow-hidden rounded-lg bg-ink/6"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={TRANSITIONS.draw}
      >
        {segments.map(({ value: status, countKey, plural, color }) => {
          const count = counts[countKey]
          const summary = `${plural}: ${count} מתוך ${counts.total} (${Math.round((count / counts.total) * 100)}%)`
          return (
            <Tooltip key={status} content={summary}>
              <motion.button
                layout
                transition={TRANSITIONS.status}
                type="button"
                aria-label={summary}
                aria-pressed={status === value}
                onClick={() => onChange(status === value ? '' : status)}
                onPointerEnter={() => setHovered(status)}
                onPointerLeave={() => setHovered('')}
                // The minimum keeps a status with few proposals large enough to click.
                style={{ flexGrow: count }}
                className={cn(
                  'min-w-6 basis-0 rounded-sm transition-opacity duration-180 focus-visible:-outline-offset-2 focus-visible:outline-ink',
                  color,
                  highlighted && highlighted !== status && 'opacity-35',
                )}
              />
            </Tooltip>
          )
        })}
      </motion.div>

      <div role="group" aria-label="סינון לפי מצב" className="mt-4 flex flex-wrap gap-2">
        {choices.map(({ value: status, countKey, plural, color }) => {
          const isSelected = status === value
          return (
            <motion.button
              key={countKey}
              whileTap={{ scale: 0.985 }}
              transition={TRANSITIONS.tap}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(status)}
              onPointerEnter={() => setHovered(status)}
              onPointerLeave={() => setHovered('')}
              className={cn(
                CONTROL_CLASS,
                'flex h-11 items-center gap-2 rounded-xl px-3.5',
                isSelected ? cn(SOLID_CLASS, 'font-medium') : IDLE_CLASS,
              )}
            >
              {color && <span aria-hidden="true" className={cn('size-2.5 rounded-sm ring-1 ring-white/50', color)} />}
              {plural}{' '}
              <span className={cn('font-mono text-sm tabular-nums', !isSelected && 'text-ink-muted')}>{counts[countKey]}</span>
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}
