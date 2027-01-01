import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Building2, Search, X } from 'lucide-react'
import { TRANSITIONS } from '../../motion/tokens.js'
import { filterCandidates } from '../../utils/delegation.js'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import Card from '../ui/Card.jsx'
import DropdownSelect from '../ui/DropdownSelect.jsx'
import Input from '../ui/Input.jsx'
import { CrossFade, SmoothCollapse } from '../ui/MotionPrimitives.jsx'
import CandidateRow from './CandidateRow.jsx'
import NameChain from './NameChain.jsx'

const ALL_DEPARTMENTS = 'כל המחלקות'
const NO_FILTERS = { query: '', department: '' }
const ROW_HEIGHT = 4.75 // In rem, of a row with one line of controls.
const LIST_HEIGHT = 34

/** Why the last choice was refused. A cycle is shown name by name, as the server found it. */
function RefusedChoice({ error: { message, cyclePath, candidate }, hasDelegate, onDismiss }) {
  return (
    <Alert action={(
      <Button variant="ghost" aria-label="סגירת ההודעה" className="size-11 px-0" onClick={onDismiss}>
        <X aria-hidden="true" className="size-4.5" />
      </Button>
    )}
    >
      {cyclePath ? (
        <>
          לא ניתן לבחור ב<bdi className="font-semibold">{candidate.fullName}</bdi> כנציג/ה — בחירה זו יוצרת מעגל האצלה:{' '}
          <NameChain names={cyclePath.map(({ fullName }) => fullName)} />.{' '}
          {hasDelegate ? 'הנציג הקודם שלך נשמר.' : 'לא נבחר נציג.'}
        </>
      ) : message}
    </Alert>
  )
}

function NoMatches({ hasFilters, onClear }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={TRANSITIONS.panel}
      className="mt-2 rounded-2xl border border-dashed border-field/60 px-6 py-10 text-center"
    >
      <p className="font-semibold">{hasFilters ? 'לא נמצאו עובדי AirFlow שמתאימים לחיפוש' : 'עדיין אין עובדי AirFlow נוספים במערכת'}</p>
      {hasFilters && <Button variant="secondary" className="mt-4" onClick={onClear}>איפוס סינון</Button>}
    </motion.div>
  )
}

/**
 * The colleagues I can choose. `choice` comes from useDelegate. Who my delegate is comes only from
 * `delegate`, and not from the list, so both always agree.
 */
export default function DelegatePickerCard({ people, delegate, choice, onChoose }) {
  const [filters, setFilters] = useState(NO_FILTERS)
  const messageRef = useRef(null)
  const isFirstList = useRef(true)
  const { pending, dismissError } = choice
  const error = choice.error?.candidate ? choice.error : null
  const { candidates, departments } = people
  const shown = filterCandidates(candidates, filters)
  const hasFilters = Boolean(filters.query.trim() || filters.department)
  const filterKey = `${filters.query.trim()}|${filters.department}`
  const changeFilters = (changes) => setFilters((current) => ({ ...current, ...changes }))

  // The pressed button can be far below the message. It is still growing now, so the margins below leave room for it.
  useEffect(() => {
    if (error) messageRef.current.scrollIntoView({ block: 'nearest' })
  }, [error])

  // Only rows that come back after the first list fade in.
  useEffect(() => {
    isFirstList.current = false
  }, [])

  function handleDismiss() {
    dismissError()
    messageRef.current.focus({ preventScroll: true }) // The pressed X is gone, and the keyboard keeps its place.
  }

  return (
    <Card title="בחירה או החלפה של נציג">
      <div ref={messageRef} tabIndex={-1} className="scroll-mt-32 scroll-mb-64 outline-none">
        <SmoothCollapse open={Boolean(error)}>
          <CrossFade id={error?.candidate.id} freeSpace transition={TRANSITIONS.panel} className="pb-5">
            {error && <RefusedChoice error={error} hasDelegate={Boolean(delegate)} onDismiss={handleDismiss} />}
          </CrossFade>
        </SmoothCollapse>
      </div>
      <div className="grid gap-x-4 gap-y-4 md:grid-cols-[1fr_17rem]">
        <Input
          label="חיפוש" icon={Search} placeholder="חיפוש לפי שם, מחלקה או אימייל..." autoComplete="off"
          value={filters.query} onChange={(event) => changeFilters({ query: event.target.value })}
          onClear={() => changeFilters({ query: '' })} hasMessage={false}
        />
        <DropdownSelect
          label="מחלקה" icon={Building2} options={[ALL_DEPARTMENTS, ...departments]}
          value={filters.department || ALL_DEPARTMENTS}
          onChange={(option) => changeFilters({ department: option === ALL_DEPARTMENTS ? '' : option })}
        />
      </div>
      <p role="status" className="mt-4 mb-1 text-sm text-ink-muted tabular-nums">
        {hasFilters ? `מוצגים ${shown.length} מתוך ${candidates.length} עובדי AirFlow` : `${candidates.length} עובדי AirFlow`}
      </p>
      {/* As high as the whole list, so a search never moves the page. */}
      <div className="flow-root" style={{ minHeight: `${Math.min(LIST_HEIGHT, candidates.length * ROW_HEIGHT)}rem` }}>
        {shown.length === 0 && <NoMatches hasFilters={hasFilters} onClear={() => setFilters(NO_FILTERS)} />}
        {/* layoutScroll: the rows below glide to their new places, also when the list is scrolled. */}
        <motion.ul layoutScroll aria-label="עובדי AirFlow" className="scroll-slim -ms-1 -me-3.5" style={{ maxHeight: `${LIST_HEIGHT}rem` }}>
          {shown.map((candidate) => (
            <CandidateRow
              key={candidate.id}
              candidate={candidate}
              isCurrent={candidate.id === delegate?.id}
              hasDelegate={Boolean(delegate)}
              isPending={pending === candidate.id}
              isLocked={pending !== null}
              filterKey={filterKey}
              fadesIn={!isFirstList.current}
              onChoose={onChoose}
            />
          ))}
        </motion.ul>
      </div>
    </Card>
  )
}
