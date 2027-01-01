import { VOTES } from '../../constants/votes.js'
import { cn } from '../../utils/cn.js'

const TONES = {
  FOR: { strip: 'bg-emerald/10 text-emerald-ink', dot: VOTES.FOR.dot },
  AGAINST: { strip: 'bg-rose/8 text-rose', dot: VOTES.AGAINST.dot },
  // The light grey of the chart would disappear on this grey strip, so the dot is a darker slate.
  NONE: { strip: 'bg-ink/5 text-ink', dot: 'bg-ink-muted' },
}

/**
 * How the member's own vote counts. Read-only, so it has no border: the vote buttons are right below it.
 * The dot has the color of the vote. Not a check mark, because a red one beside "against" is confusing.
 * `choice` is 'FOR', 'AGAINST' or null.
 */
export default function VoteStatusStrip({ choice, title, className, children }) {
  const { strip, dot } = TONES[choice ?? 'NONE']
  return (
    <div data-vote-strip className={cn('flex cursor-default flex-col justify-center rounded-2xl px-4 py-3', strip, className)}>
      <div className="flex items-center gap-2.5">
        <span aria-hidden="true" data-dot className={cn('size-2 shrink-0 rounded-full', dot)} />
        <p className="font-semibold">{title}</p>
      </div>
      {children && <p className="mt-0.5 ps-4.5 text-sm leading-relaxed text-ink-muted">{children}</p>}
    </div>
  )
}
