import { useCallback } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { proposalsApi } from '../api/apiClient.js'
import AuthorLine from '../components/proposals/AuthorLine.jsx'
import ProposalPageSkeleton from '../components/proposals/ProposalPageSkeleton.jsx'
import ProposalTimeline from '../components/proposals/ProposalTimeline.jsx'
import StatusBadge from '../components/proposals/StatusBadge.jsx'
import Alert from '../components/ui/Alert.jsx'
import BackLink from '../components/ui/BackLink.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button, { getButtonClass } from '../components/ui/Button.jsx'
import Card from '../components/ui/Card.jsx'
import { CrossFade, StaggerItem } from '../components/ui/MotionPrimitives.jsx'
import LiveResultsCard from '../components/voting/LiveResultsCard.jsx'
import PersonalVoteCard from '../components/voting/PersonalVoteCard.jsx'
import { ERROR_CODES } from '../constants/errorCodes.js'
import { getTopicLabel } from '../constants/proposals.js'
import { getNextProposalChange, useLiveData } from '../hooks/useLiveData.js'
import { useProposalStream } from '../hooks/useProposalStream.js'
import { useVote } from '../hooks/useVote.js'
import { applyResult, getNewestProposal } from '../utils/results.js'

const getNextChange = (proposal, now) => getNextProposalChange([proposal], now)

/** The server answers "invalid ID" to an address such as /proposals/abc. For the reader it is the same. */
function isMissing(error) {
  return error?.code === ERROR_CODES.NOT_FOUND || error?.code === ERROR_CODES.VALIDATION_FAILED
}

function NotFound() {
  return (
    <div className="rounded-2xl border border-dashed border-field/60 px-6 py-16 text-center">
      <h1 className="text-2xl font-semibold">ההצעה לא נמצאה</h1>
      <p className="mt-2 text-ink-muted">ייתכן שהקישור שגוי. כל ההצעות של עובדי AirFlow מופיעות בדף הראשי.</p>
      <Link to="/" className={getButtonClass('primary', 'mt-6')}>לכל ההצעות</Link>
    </div>
  )
}

function ProposalDetails({ proposal, voting, isLive }) {
  const { title, description, topic, status, createdByName, createdByDepartment, isMine, tally, myVote } = proposal
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem] lg:grid-rows-[auto_1fr]">
      <StaggerItem index={0} className="min-w-0">
        <Card className="sm:p-8">
          <div className="flex flex-wrap gap-2">
            <CrossFade id={status} className="*:flex"><StatusBadge status={status} /></CrossFade>
            <Badge>{getTopicLabel(topic)}</Badge>
            {isMine && <Badge tone="ink">ההצעה שלי</Badge>}
          </div>
          <h1 className="mt-4 text-[clamp(1.6rem,3vw,2.25rem)] leading-tight font-semibold text-balance"><bdi>{title}</bdi></h1>
          <AuthorLine name={createdByName} department={createdByDepartment} className="mt-2" />
          <p className="mt-6 max-w-[70ch] text-lg leading-relaxed wrap-anywhere whitespace-pre-line">{description}</p>
        </Card>
      </StaggerItem>

      {/* On a phone the schedule comes right after the text; on a wide screen it is beside it. */}
      <StaggerItem index={1} className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <Card title="לוח זמנים">
          <ProposalTimeline proposal={proposal} />
          <p className="mt-6 flex gap-2 border-t border-hairline pt-4 text-sm leading-relaxed text-ink-muted">
            <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            אחרי הפרסום אי אפשר לשנות את ההצעה או את המועדים שלה.
          </p>
        </Card>
      </StaggerItem>

      <div className="min-w-0 space-y-6">
        <StaggerItem index={2}><PersonalVoteCard status={status} myVote={myVote} voting={voting} /></StaggerItem>
        <StaggerItem index={3}><LiveResultsCard status={status} tally={tally} isLive={isLive} /></StaggerItem>
      </div>
    </div>
  )
}

export default function ProposalPage() {
  const { id } = useParams()
  const { state } = useLocation()
  const load = useCallback(() => proposalsApi.get(id), [id])
  const {
    data: proposal, error, isLoading, retry, refresh, reload, update,
  } = useLiveData(load, getNextChange, getNewestProposal)

  // The page owns the proposal. Votes and live updates change it here, and the cards only show it.
  const handleResult = useCallback((result) => update((current) => applyResult(current, result)), [update])
  const voting = useVote(id, handleResult, reload)
  const isLive = useProposalStream({
    proposalId: id, isOpen: proposal?.status === 'OPEN', onResult: handleResult, refresh,
  })

  return (
    <div className="mx-auto max-w-6xl px-3 pt-8 pb-16">
      {/* The dashboard sends its address, so its filters are still there on the way back. */}
      <BackLink to={state?.backTo ?? '/'}>חזרה להצעות</BackLink>
      {!proposal && isLoading && <ProposalPageSkeleton />}
      {!proposal && isMissing(error) && <NotFound />}
      {error && !isMissing(error) && (
        <Alert className="mb-6" action={<Button variant="secondary" className="h-10" onClick={retry}>נסו שוב</Button>}>
          {proposal ? 'ההצעה לא התעדכנה.' : 'ההצעה לא נטענה.'} {error.message}
        </Alert>
      )}
      {proposal && <ProposalDetails proposal={proposal} voting={voting} isLive={isLive} />}
    </div>
  )
}
