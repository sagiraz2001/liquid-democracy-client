import { cn } from '../../utils/cn.js'

const TONES = {
  neutral: 'border-hairline bg-canvas text-ink-muted',
  sky: 'border-sky/25 bg-sky/8 text-sky-ink',
  amber: 'border-amber/30 bg-amber/8 text-amber-ink',
  emerald: 'border-emerald/30 bg-emerald/8 text-emerald-ink',
}

export default function Badge({ tone = 'neutral', className, children }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-sm font-medium', TONES[tone], className)}>
      {children}
    </span>
  )
}
