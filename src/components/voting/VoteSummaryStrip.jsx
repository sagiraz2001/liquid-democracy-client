import { motion } from 'framer-motion'
import { VOTES } from '../../constants/votes.js'
import { TRANSITIONS } from '../../motion/tokens.js'
import { cn } from '../../utils/cn.js'
import { getProposalOutcome } from '../../utils/results.js'
import AnimatedNumber from '../ui/AnimatedNumber.jsx'
import Badge from '../ui/Badge.jsx'

function Count({ choice, value }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className={cn('size-2 rounded-full', VOTES[choice].dot)} />
      {VOTES[choice].label} <AnimatedNumber value={value} />
    </span>
  )
}

/** Two colours that share one thin line. Each grows from its own end. */
function MiniBar({ forShare }) {
  return (
    <span aria-hidden="true" data-mini-bar className="relative h-1 w-28 overflow-hidden rounded-full">
      <motion.span className="absolute inset-0 origin-right bg-emerald" initial={{ scaleX: 0 }} animate={{ scaleX: forShare }} transition={TRANSITIONS.bar} />
      <motion.span className="absolute inset-0 origin-left bg-rose" initial={{ scaleX: 0 }} animate={{ scaleX: 1 - forShare }} transition={TRANSITIONS.bar} />
    </span>
  )
}

const OUTCOME_TONES = { PASSED: 'emerald', REJECTED: 'rose', TIE: 'neutral', NO_VOTES: 'neutral' }

/** The verdict. Only for a closed proposal. */
function OutcomeBadge({ tally }) {
  const { key, shortBadge } = getProposalOutcome(tally)
  return <Badge tone={OUTCOME_TONES[key]}>{shortBadge}</Badge>
}

function MyVoteBadge({ status, myVote }) {
  const { choice, notCountedReason } = myVote
  if (choice) {
    const source = myVote.status === 'VOTED_DELEGATED' ? 'דרך נציג' : 'הצבעת'
    return <Badge tone={choice === 'FOR' ? 'emerald' : 'rose'}>{source}: {VOTES[choice].label}</Badge>
  }
  // With a delegate who has not voted, the vote is on its way: it is only not counted yet.
  if (status === 'OPEN' && myVote.status === 'NOT_COUNTED') return <Badge>{notCountedReason === 'CHAIN_NOT_VOTED' ? 'טרם נספר' : 'טרם הצבעת'}</Badge>
  return null
}

/** The votes of one proposal, for its card on the dashboard. Nothing to show before the voting opens. */
export default function VoteSummaryStrip({ status, tally, myVote }) {
  if (status === 'SCHEDULED') return null
  const { forTotal, againstTotal } = tally
  const total = forTotal + againstTotal
  return (
    <div className="mt-3 flex min-h-7 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {status === 'CLOSED' && <OutcomeBadge tally={tally} />}
      {/* "Not yet" is true only while it is open. A closed proposal has its own badge for this. */}
      {status === 'OPEN' && total === 0 && <span className="text-ink-muted">טרם נספרו קולות</span>}
      {total > 0 && (
        <>
          <span className="font-medium"><Count choice="FOR" value={forTotal} /> · <Count choice="AGAINST" value={againstTotal} /></span>
          <MiniBar forShare={forTotal / total} />
        </>
      )}
      <MyVoteBadge status={status} myVote={myVote} />
    </div>
  )
}
