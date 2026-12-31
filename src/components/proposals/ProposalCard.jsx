import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getTopicLabel } from '../../constants/proposals.js'
import { formatDateTime } from '../../utils/dateFormat.js'
import Badge from '../ui/Badge.jsx'
import VoteSummaryStrip from '../voting/VoteSummaryStrip.jsx'
import AuthorLine from './AuthorLine.jsx'
import Countdown from './Countdown.jsx'

/** What the time column says for each status. */
function ProposalTime({ status, opensAt, closesAt }) {
  if (status === 'CLOSED') {
    return (
      <>
        <span className="text-sm text-ink-muted">נסגרה</span>
        <time dateTime={closesAt} className="font-medium">{formatDateTime(closesAt)}</time>
      </>
    )
  }
  const isOpen = status === 'OPEN'
  return (
    <>
      <span className="text-sm text-ink-muted">{isOpen ? 'נסגרת בעוד' : 'נפתחת בעוד'}</span>
      <Countdown until={isOpen ? closesAt : opensAt} className="text-lg font-semibold" />
    </>
  )
}

/** `backTo` is the dashboard address with its filters, for the way back from the proposal. */
export default function ProposalCard({ proposal, backTo }) {
  const { id, title, description, topic, status, createdByName, createdByDepartment, isMine, tally, myVote } = proposal
  return (
    <article className="group relative grid gap-x-6 gap-y-3 rounded-2xl border border-hairline bg-porcelain p-5 pe-13 transition-[border-color,box-shadow,scale] duration-160 hover:border-ink/35 hover:shadow-[0_10px_24px_-18px_rgb(9_26_50/0.55)] has-[a:active]:scale-[0.985] motion-reduce:has-[a:active]:scale-100 sm:grid-cols-[1fr_11.5rem]">
      <div className="min-w-0">
        <h3 className="text-lg leading-snug font-semibold">
          {/* The link covers the whole card, but its name stays short for screen readers. */}
          <Link to={`/proposals/${id}`} state={{ backTo }} className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-offset-3 focus-visible:after:outline-sky group-hover:text-sky-ink">
            <bdi>{title}</bdi>
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 leading-relaxed wrap-anywhere text-ink-muted">{description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-muted">
          <Badge>{getTopicLabel(topic)}</Badge>
          {isMine && <Badge tone="ink">ההצעה שלי</Badge>}
          <AuthorLine name={createdByName} department={createdByDepartment} />
        </div>
        <VoteSummaryStrip status={status} tally={tally} myVote={myVote} />
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-hairline pt-3 sm:flex-col sm:flex-nowrap sm:items-start sm:justify-center sm:border-s sm:border-t-0 sm:ps-5 sm:pt-0">
        <ProposalTime {...proposal} />
      </div>
      {/* Shows that the card opens. Only decoration: the link above already covers the whole card. */}
      <ChevronLeft
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 end-4 my-auto size-5 text-ink-muted transition-[translate,color] duration-200 group-hover:-translate-x-1 group-hover:text-sky-ink motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
      />
    </article>
  )
}
