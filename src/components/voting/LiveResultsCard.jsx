import { useState } from 'react'
import { Lock } from 'lucide-react'
import { getResults } from '../../utils/results.js'
import AnimatedNumber from '../ui/AnimatedNumber.jsx'
import Badge from '../ui/Badge.jsx'
import Card from '../ui/Card.jsx'
import HelpTip from '../ui/HelpTip.jsx'
import { CrossFade, SmoothCollapse } from '../ui/MotionPrimitives.jsx'
import OutcomeStrip from './OutcomeStrip.jsx'
import ResultsDonutChart from './ResultsDonutChart.jsx'
import ResultsTable from './ResultsTable.jsx'

const TITLES = { SCHEDULED: 'תוצאות ההצבעה', OPEN: 'תוצאות בזמן אמת', CLOSED: 'תוצאות סופיות' }

/** `isLive` is null until it is known, and then nothing is shown yet. */
function getBadgeName(status, isLive) {
  if (status === 'CLOSED') return 'locked'
  if (status !== 'OPEN' || isLive === null) return 'none'
  return isLive ? 'live' : 'refreshing'
}

const BADGES = {
  none: null,
  locked: <Badge><Lock aria-hidden="true" className="size-3.5" />תוצאה נעולה</Badge>,
  refreshing: <Badge>עדכון אוטומטי</Badge>,
  live: (
    <Badge tone="emerald">
      <span aria-hidden="true" className="size-2 animate-live rounded-full bg-emerald motion-reduce:animate-none" />
      שידור חי
    </Badge>
  ),
}

/** The chart and the table share one highlight, by mouse, touch or keyboard. */
function ResultsBoard({ tally, isClosed }) {
  const [highlighted, setHighlighted] = useState(null)
  const results = getResults(tally)

  function getHighlightProps(key) {
    return {
      // A finger has no hover: it "enters" and "leaves" within one tap, so only the click counts.
      onPointerEnter: (event) => event.pointerType !== 'touch' && setHighlighted(key),
      onPointerLeave: (event) => event.pointerType !== 'touch' && setHighlighted(null),
      onClick: () => setHighlighted(key),
      onFocus: () => setHighlighted(key),
      onBlur: () => setHighlighted(null),
    }
  }

  return (
    <>
      {/* Opens smoothly when the voting ends while the page is open. The region is always there, so it is announced. */}
      <div role="status">
        <SmoothCollapse open={isClosed}>
          <div className="pb-6"><OutcomeStrip tally={tally} /></div>
        </SmoothCollapse>
      </div>
      {/* A press anywhere else in this area clears the highlight that a tap left. */}
      <div
        onPointerDown={() => setHighlighted(null)}
        className="grid items-center gap-x-8 gap-y-6 sm:grid-cols-[auto_1fr]"
      >
        <ResultsDonutChart results={results} highlighted={highlighted} getHighlightProps={getHighlightProps} />
        <ResultsTable results={results} highlighted={highlighted} getHighlightProps={getHighlightProps} />
      </div>
      <p className="mt-5 border-t border-hairline pt-4 text-sm text-ink-muted">
        מתוך <AnimatedNumber value={tally.eligibleVoters} /> עובדי AirFlow{tally.isFinal && ' · ספירה נעולה למועד הסגירה'}
      </p>
    </>
  )
}

/** The results of one proposal, live while it is open. */
export default function LiveResultsCard({ status, tally, isLive }) {
  const badgeName = getBadgeName(status, isLive)
  const isScheduled = status === 'SCHEDULED'
  return (
    <Card
      title={<CrossFade id={status}>{TITLES[status]}</CrossFade>}
      help={status === 'OPEN' && (
        <HelpTip label="תוצאות בזמן אמת">התוצאות מתעדכנות אוטומטית ברגע שעובדי AirFlow מצביעים, ללא צורך ברענון העמוד.</HelpTip>
      )}
      aside={<div role="status"><CrossFade id={badgeName} className="justify-items-end whitespace-nowrap *:flex">{BADGES[badgeName]}</CrossFade></div>}
    >
      {/* Open and closed share one board, so the chart stays in place when the voting ends. */}
      <CrossFade id={isScheduled ? 'waiting' : 'results'} animateFirst>
        {isScheduled
          ? <p className="leading-relaxed text-ink-muted">ספירת הקולות תתחיל אוטומטית עם פתיחת ההצבעה.</p>
          : <ResultsBoard tally={tally} isClosed={status === 'CLOSED'} />}
      </CrossFade>
    </Card>
  )
}
