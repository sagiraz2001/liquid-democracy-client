import { useCallback } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { FilePlus2, Tags } from 'lucide-react'
import { proposalsApi } from '../api/apiClient.js'
import FlightCorridor from '../components/brand/FlightCorridor.jsx'
import ProposalCard from '../components/proposals/ProposalCard.jsx'
import StatusBar from '../components/proposals/StatusBar.jsx'
import TeamStrip from '../components/TeamStrip.jsx'
import Alert from '../components/ui/Alert.jsx'
import Button, { getButtonClass } from '../components/ui/Button.jsx'
import Card from '../components/ui/Card.jsx'
import DropdownSelect from '../components/ui/DropdownSelect.jsx'
import { StaggerItem } from '../components/ui/MotionPrimitives.jsx'
import Skeleton from '../components/ui/Skeleton.jsx'
import { STATUSES, TOPIC_LABELS, getStatus, getTopicByLabel } from '../constants/proposals.js'
import { useAuth } from '../context/AuthContext.jsx'
import { getNextProposalChange, useLiveData } from '../hooks/useLiveData.js'
import { cn } from '../utils/cn.js'

const ALL_TOPICS = 'כל הנושאים'
const getNextChange = ({ proposals }, now) => getNextProposalChange(proposals, now)

function NewProposalLink({ variant, className }) {
  return (
    <Link to="/proposals/new" className={getButtonClass(variant, className)}>
      <FilePlus2 aria-hidden="true" className="size-4.5" />
      הצעה חדשה
    </Link>
  )
}

function EmptyBoard({ hasFilters, onClear }) {
  return (
    <div className="rounded-2xl border border-dashed border-field/60 px-6 py-12 text-center">
      <p className="text-lg font-semibold">{hasFilters ? 'אין הצעות שמתאימות לסינון' : 'עדיין אין הצעות'}</p>
      <p className="mt-1 text-ink-muted">
        {hasFilters ? 'אפשר לבחור מצב או נושא אחר, או לאפס את הסינון.' : 'ההצעה הראשונה של עובדי AirFlow יכולה להיות שלכם.'}
      </p>
      {hasFilters && <Button variant="secondary" className="mt-5" onClick={onClear}>איפוס סינון</Button>}
      {!hasFilters && <NewProposalLink className="mt-5" />}
    </div>
  )
}

/** The filters, one group title and three cards, in their real sizes. */
function BoardSkeleton() {
  return (
    <div role="status" className="mt-6 space-y-3">
      <span className="sr-only">טוענים את ההצעות…</span>
      <Skeleton className="mb-8 h-75 rounded-2xl md:h-41" />
      <Skeleton className="h-7 w-24" />
      {[1, 2, 3].map((key) => <Skeleton key={key} className="h-70 rounded-2xl sm:h-46" />)}
    </div>
  )
}

/** The server already sorted the list by status, so grouping keeps its order. */
function ProposalGroups({ proposals, backTo }) {
  let index = 0 // Of the card in the whole list, so the cards enter one after another across the groups.
  return STATUSES.map(({ value, plural }) => {
    const group = proposals.filter(({ status }) => status === value)
    if (group.length === 0) return null
    return (
      <section key={value} aria-label={`הצעות ${plural}`} className="mb-8 last:mb-0">
        <h2 className="mb-3 text-lg font-semibold">{plural}</h2>
        <ul className="space-y-3">
          {group.map((proposal) => (
            <li key={proposal.id}>
              <StaggerItem index={index++}><ProposalCard proposal={proposal} backTo={backTo} /></StaggerItem>
            </li>
          ))}
        </ul>
      </section>
    )
  })
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { search } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  // The address owns the filters. Someone can type anything there, so unknown values mean "all".
  const status = getStatus(searchParams.get('status'))?.value ?? ''
  const topic = Object.hasOwn(TOPIC_LABELS, searchParams.get('topic') ?? '') ? searchParams.get('topic') : ''

  const load = useCallback(() => proposalsApi.list({ status, topic }), [status, topic])
  const { data, error, isLoading, retry } = useLiveData(load, getNextChange)

  function changeFilters(changes) {
    const filters = Object.entries({ status, topic, ...changes }).filter(([, value]) => value)
    // One history entry for the dashboard, so Back leaves it instead of undoing every click.
    setSearchParams(filters, { replace: true, preventScrollReset: true })
  }

  return (
    <div className="mx-auto max-w-6xl px-3 pt-8 pb-16">
      <div className="flight-deck relative overflow-hidden rounded-3xl px-6 py-8 sm:px-10 sm:py-10">
        <div className="absolute inset-y-0 end-0 hidden w-2/5 md:block">
          <FlightCorridor showLabels={false} />
        </div>
        <div className="relative md:max-w-[58%]">
          <h1 className="text-[clamp(1.7rem,3.4vw,2.5rem)] leading-tight font-semibold">
            שלום, <bdi>{user?.fullName}</bdi>
          </h1>
          <p className="mt-2 text-lg leading-relaxed text-white/75">כל ההצעות של עובדי AirFlow במקום אחד: קוראים, עוקבים ומציעים.</p>
          <NewProposalLink variant="secondary" className="mt-6" />
        </div>
      </div>

      {data && (
        <Card className="mt-6">
          <div className="grid items-end gap-x-8 gap-y-5 md:grid-cols-[1fr_16rem]">
            <StatusBar counts={data.counts} value={status} onChange={(value) => changeFilters({ status: value })} />
            <DropdownSelect
              label="נושא" icon={Tags} options={[ALL_TOPICS, ...Object.values(TOPIC_LABELS)]}
              value={TOPIC_LABELS[topic] ?? ALL_TOPICS}
              onChange={(label) => changeFilters({ topic: getTopicByLabel(label) })}
            />
          </div>
        </Card>
      )}

      {!data && isLoading && <BoardSkeleton />}
      <div className={data ? 'mt-8' : 'mt-6'} aria-busy={isLoading}>
        {error && (
          <Alert className="mb-6" action={<Button variant="secondary" className="h-10" onClick={retry}>נסו שוב</Button>}>
            {data ? 'הרשימה לא התעדכנה.' : 'ההצעות לא נטענו.'} {error.message}
          </Alert>
        )}
        {data && (
          <div className={cn('transition-opacity duration-180', isLoading && 'opacity-50')}>
            {data.proposals.length === 0
              ? <EmptyBoard hasFilters={Boolean(status || topic)} onClear={() => changeFilters({ status: '', topic: '' })} />
              : <ProposalGroups proposals={data.proposals} backTo={`/${search}`} />}
          </div>
        )}
      </div>

      <div className="mt-10">
        <TeamStrip />
      </div>
    </div>
  )
}
