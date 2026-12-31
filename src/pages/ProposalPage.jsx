import { useCallback } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowRight, Lock, Vote } from 'lucide-react'
import { proposalsApi } from '../api/apiClient.js'
import ProposalTimeline from '../components/proposals/ProposalTimeline.jsx'
import StatusBadge from '../components/proposals/StatusBadge.jsx'
import Alert from '../components/ui/Alert.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button, { getButtonClass } from '../components/ui/Button.jsx'
import Card from '../components/ui/Card.jsx'
import { ERROR_CODES } from '../constants/errorCodes.js'
import { getTopicLabel } from '../constants/proposals.js'
import { getNextProposalChange, useLiveData } from '../hooks/useLiveData.js'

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

function PageSkeleton() {
  return (
    <div role="status" className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <span className="sr-only">טוענים את ההצעה…</span>
      <div className="h-80 animate-pulse rounded-2xl border border-hairline bg-porcelain motion-reduce:animate-none" />
      <div className="h-80 animate-pulse rounded-2xl border border-hairline bg-porcelain motion-reduce:animate-none" />
    </div>
  )
}

function ProposalDetails({ proposal }) {
  const { title, description, topic, status, createdByName, createdByDepartment, isMine } = proposal
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem] lg:grid-rows-[auto_1fr]">
      <Card className="min-w-0 sm:p-8">
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={status} />
          <Badge>{getTopicLabel(topic)}</Badge>
          {isMine && <Badge className="border-ink bg-ink text-white">ההצעה שלי</Badge>}
        </div>
        <h1 className="mt-4 text-[clamp(1.6rem,3vw,2.25rem)] leading-tight font-semibold text-balance"><bdi>{title}</bdi></h1>
        <p className="mt-2 text-ink-muted">
          הוצעה על ידי <bdi className="font-medium text-ink">{createdByName}</bdi>
          {createdByDepartment && <>, <bdi>{createdByDepartment}</bdi></>}
        </p>
        <p className="mt-6 max-w-[70ch] text-lg leading-relaxed wrap-anywhere whitespace-pre-line">{description}</p>
      </Card>

      {/* On a phone the schedule comes right after the text; on a wide screen it is beside it. */}
      <Card title="לוח זמנים" className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <ProposalTimeline proposal={proposal} />
        <p className="mt-6 flex gap-2 border-t border-hairline pt-4 text-sm leading-relaxed text-ink-muted">
          <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          אחרי הפרסום אי אפשר לשנות את ההצעה או את המועדים שלה.
        </p>
      </Card>

      <Card title="הצבעה ותוצאות" icon={Vote}>
        <p className="font-medium">ההצבעה באתר עדיין לא זמינה.</p>
        <p className="mt-1 max-w-[65ch] leading-relaxed text-ink-muted">
          כשהיא תתווסף, יופיעו כאן מצב הקול שלכם ותוצאות ההצבעה. עד אז לא נספרים קולות, ולכן אין תוצאות להציג.
        </p>
      </Card>
    </div>
  )
}

export default function ProposalPage() {
  const { id } = useParams()
  const { state } = useLocation()
  const load = useCallback(() => proposalsApi.get(id), [id])
  const { data: proposal, error, isLoading, retry } = useLiveData(load, getNextChange)

  return (
    <div className="mx-auto max-w-6xl px-3 pt-8 pb-16">
      {/* The dashboard sends its address, so its filters are still there on the way back. */}
      <Link to={state?.backTo ?? '/'} className="mb-4 inline-flex h-11 items-center gap-2 rounded-lg pe-3 font-medium text-ink-muted hover:text-ink">
        <ArrowRight aria-hidden="true" className="size-4.5" />
        חזרה להצעות
      </Link>
      {!proposal && isLoading && <PageSkeleton />}
      {!proposal && isMissing(error) && <NotFound />}
      {error && !isMissing(error) && (
        <Alert className="mb-6" action={<Button variant="secondary" className="h-10" onClick={retry}>נסו שוב</Button>}>
          {proposal ? 'ההצעה לא התעדכנה.' : 'ההצעה לא נטענה.'} {error.message}
        </Alert>
      )}
      {proposal && <ProposalDetails proposal={proposal} />}
    </div>
  )
}
