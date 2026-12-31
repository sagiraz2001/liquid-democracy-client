import { cn } from '../../utils/cn.js'

const TONES = {
  neutral: 'bg-ink/6 text-ink-muted',
  sky: 'bg-sky/10 text-sky-ink',
  amber: 'bg-amber/8 text-amber-ink',
  rose: 'bg-rose/8 text-rose',
  ink: 'bg-ink/12 text-ink',
  emerald: 'bg-emerald/10 text-emerald-ink',
}

/**
 * Read-only information. A flat pill with no border, shadow or hover, so that it never looks like a button:
 * everything that can be pressed has less rounded corners. Never put one inside a button.
 */
export default function Badge({ tone = 'neutral', className, children }) {
  return (
    <span className={cn('inline-flex items-center cursor-default gap-1.5 rounded-full border-0 px-2.5 py-0.75 text-sm font-medium shadow-none select-none', TONES[tone], className)}>
      {children}
    </span>
  )
}
