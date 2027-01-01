import { getProposalOutcome } from '../../utils/results.js'
import Badge from '../ui/Badge.jsx'
import HelpTip from '../ui/HelpTip.jsx'

// A little stronger than an ordinary badge, because this is the headline of the closed proposal.
// Emerald stops at 11%: a stronger tint would take its text below the AA contrast.
const PILLS = {
  PASSED: { tone: 'emerald', className: 'bg-emerald/11' },
  REJECTED: { tone: 'rose', className: 'bg-rose/12' },
  TIE: { tone: 'ink' },
  NO_VOTES: { tone: 'neutral', className: 'bg-ink/10' },
}

/**
 * The verdict of a closed proposal: a calm panel with one colored pill. No check or X icon, because an X
 * looks like an error or a close button. Never show it before the closing.
 */
export default function OutcomeStrip({ tally }) {
  const { key, label, detail } = getProposalOutcome(tally)
  const { tone, className = '' } = PILLS[key]
  return (
    <div data-outcome={key} className="flex cursor-default items-center gap-3 rounded-xl border border-hairline bg-canvas/50 px-4 py-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
        <Badge tone={tone} className={`px-3 py-1 text-base font-semibold ${className}`}>{label}</Badge>
        <p className="text-sm text-ink-muted tabular-nums">{detail}</p>
      </div>
      <HelpTip label="תוצאת ההצעה">הצעה מתקבלת כאשר במועד הסגירה סך הקולות בעד גדול מסך הקולות נגד.</HelpTip>
    </div>
  )
}
