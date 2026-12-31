import { CircleCheck, CircleDashed } from 'lucide-react'
import { cn } from '../../utils/cn.js'

const TONES = {
  FOR: 'bg-emerald/10 text-emerald-ink',
  AGAINST: 'bg-rose/8 text-rose',
  NONE: 'bg-ink/5 text-ink',
}

/** How the member's own vote counts. Read-only, so it has no border: the vote buttons are right below it. `choice` is 'FOR', 'AGAINST' or null. */
export default function VoteStatusStrip({ choice, title, className, children }) {
  const Icon = choice ? CircleCheck : CircleDashed
  return (
    <div className={cn('flex cursor-default items-center gap-3 rounded-2xl px-4 py-3', TONES[choice ?? 'NONE'], className)}>
      <Icon aria-hidden="true" className="size-6 shrink-0" />
      <div>
        <p className="font-semibold">{title}</p>
        {children && <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{children}</p>}
      </div>
    </div>
  )
}
