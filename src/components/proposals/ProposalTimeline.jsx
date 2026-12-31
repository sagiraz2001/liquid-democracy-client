import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { TRANSITIONS } from '../../motion/tokens.js'
import { cn } from '../../utils/cn.js'
import { formatDateTime } from '../../utils/dateFormat.js'
import { useServerNow } from '../../utils/serverClock.js'
import Countdown from './Countdown.jsx'

/** How much of the open time has passed. */
function ElapsedBar({ opensAt, closesAt }) {
  const start = Date.parse(opensAt)
  const share = (useServerNow() - start) / (Date.parse(closesAt) - start)
  const elapsed = Math.min(1, Math.max(0, share))
  const percent = Math.floor(elapsed * 100)
  return (
    <div className="mt-4">
      <div
        role="progressbar"
        aria-label="הזמן שעבר מאז הפתיחה"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2.5 overflow-hidden rounded-full bg-ink/8"
      >
        <motion.div
          className="h-full origin-right bg-emerald"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: elapsed }}
          transition={TRANSITIONS.draw}
        />
      </div>
      <p className="mt-1.5 text-sm text-ink-muted">עברו <span className="tabular-nums">{percent}%</span> מזמן ההצבעה</p>
    </div>
  )
}

function getSteps({ status, createdAt, opensAt, closesAt }) {
  return [
    { label: 'פורסמה', time: createdAt, isDone: true },
    { label: 'פתיחת הצבעה', time: opensAt, isDone: status !== 'SCHEDULED' },
    { label: 'סיום הצבעה', time: closesAt, isDone: status === 'CLOSED' },
  ]
}

/** The three moments in the life of a proposal, and the time left until the next one. */
export default function ProposalTimeline({ proposal }) {
  const { status, opensAt, closesAt } = proposal
  const steps = getSteps(proposal)
  return (
    <div>
      {status !== 'CLOSED' && (
        <div className="mb-7">
          <p className="text-ink-muted">{status === 'OPEN' ? 'נסגרת בעוד' : 'נפתחת בעוד'}</p>
          <Countdown until={status === 'OPEN' ? closesAt : opensAt} className="text-3xl font-semibold" />
          {status === 'OPEN' && <ElapsedBar opensAt={opensAt} closesAt={closesAt} />}
        </div>
      )}
      <ol>
        {steps.map(({ label, time, isDone }, index) => (
          <li key={label} className="relative flex gap-3.5 pb-6 last:pb-0">
            {/* The line to the next step is full only when that step was reached. */}
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={cn('absolute start-[0.6875rem] top-6 bottom-0 w-0.5', steps[index + 1].isDone ? 'bg-ink' : 'bg-hairline')}
              />
            )}
            <span
              aria-hidden="true"
              className={cn('grid size-6 shrink-0 place-items-center rounded-full border-2', isDone ? 'border-ink bg-ink text-white' : 'border-field bg-porcelain')}
            >
              {isDone && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <div>
              <p className={cn('leading-6', isDone ? 'font-semibold' : 'text-ink-muted')}>{label}</p>
              <time dateTime={time} className="text-sm text-ink-muted tabular-nums">{formatDateTime(time)}</time>
              <span className="sr-only">{isDone ? 'כבר קרה' : 'עוד לא קרה'}</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
