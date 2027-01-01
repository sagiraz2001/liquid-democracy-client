import { Link } from 'react-router-dom'
import { VOTES } from '../../constants/votes.js'
import { cn } from '../../utils/cn.js'
import VotePathDiagram from './VotePathDiagram.jsx'
import VoteStatusStrip from './VoteStatusStrip.jsx'

function DelegationLink({ children }) {
  return (
    <Link to="/delegation" className="rounded-sm font-medium text-sky-ink underline underline-offset-4 hover:text-ink hover:decoration-2">
      {children}
    </Link>
  )
}

function getTitle({ status, choice, wasEligible }, isClosed) {
  if (status === 'VOTED_DIRECT') return `${isClosed ? 'הצבעת בהצעה זו' : 'הצבעת ישירות'}: ${VOTES[choice].label}`
  if (status === 'VOTED_DELEGATED') return `הקול שלך נספר דרך נציג: ${VOTES[choice].label}`
  if (status !== 'NOT_COUNTED') return 'מצב הקול שלך אינו ידוע כרגע' // A later server may know more.
  if (!isClosed) return 'הקול שלך טרם נספר'
  return wasEligible === false ? 'לא היית רשום/ה במועד ההצבעה' : 'לא הצבעת בהצעה זו'
}

/** Inside the strip, when there is no path to draw: why the vote does not count, and what can be done. */
function StripText({ myVote: { notCountedReason }, isClosed }) {
  if (notCountedReason === 'REGISTERED_AFTER_CLOSE') return 'ההצבעה נסגרה לפני שנרשמת, ולכן הקול שלך אינו חלק מהתוצאות.'
  if (notCountedReason !== 'NO_DELEGATE') return null
  if (isClosed) return 'לא הצבעת ולא היה לך נציג במועד הסגירה, ולכן הקול שלך לא נספר.'
  return (
    <>
      עדיין לא הצבעת בעצמך ואין לך נציג פעיל. ניתן להצביע בעד או נגד למטה, או לבחור נציג קבוע ב<DelegationLink>עמוד האצלת הקול</DelegationLink>.
    </>
  )
}

/** One or two sentences under the diagram. The names come from the path itself. */
function PathText({ myVote: { status, choice, stoppedByOverride, path }, isClosed }) {
  const nameOf = (role) => <bdi className="font-medium text-ink">{path.find((step) => step.role === role)?.fullName}</bdi>
  if (status === 'VOTED_DIRECT') {
    if (isClosed) return 'ההצבעה האישית שלך גברה על בחירת הנציג בהצעה זו.'
    return <>הצבעה אישית תמיד גוברת על בחירת הנציג, בהצעה זו בלבד. בהצעות אחרות {nameOf('BYPASSED')} ממשיך/ה לייצג אותך.</>
  }
  if (status === 'VOTED_DELEGATED' && stoppedByOverride) {
    return (
      <>
        ההצבעה האישית של {nameOf('DECIDED')} בהצעה זו גוברת על ההאצלה ל{nameOf('BYPASSED')} — המסלול שלך נעצר
        אצל {nameOf('DECIDED')}, והקול שלך נספר {VOTES[choice].label}.
      </>
    )
  }
  if (status === 'VOTED_DELEGATED') return <>הקול שלך נספר יחד עם ההצבעה של {nameOf('DECIDED')}.</>
  if (isClosed) return 'אף אחד בשרשרת הנציגים שלך לא הצביע עד מועד הסגירה, ולכן הקול שלך לא נספר.'
  return (
    <>
      אף אחד בשרשרת הנציגים שלך עדיין לא הצביע בהצעה זו. ניתן להמתין לנציג, להצביע בעצמך למטה, או להחליף
      נציג ב<DelegationLink>עמוד האצלת הקול</DelegationLink>.
    </>
  )
}

/** Changes only when something on the screen changes, so a repeated live update does not fade anything. */
export function getVoteStateKey({ status, choice, path = [] }) {
  return [status, choice, ...path.map((step) => `${step.userId}-${step.role}-${step.choice}`)].join()
}

/** How my vote counts in this proposal: the strip, the path and its explanation. */
export default function MyVoteState({ myVote, isClosed }) {
  const { path = [] } = myVote
  const hasPath = path.length > 1 // Alone, or before delegation existed, there is nothing to draw.
  return (
    <>
      <VoteStatusStrip
        choice={myVote.choice}
        title={getTitle(myVote, isClosed)}
        // One height for voting without a delegate, so the buttons below stay in place when the text goes away.
        className={!isClosed && !hasPath && 'min-h-30 sm:min-h-25'}
      >
        {!hasPath && StripText({ myVote, isClosed })}
      </VoteStatusStrip>
      {hasPath && (
        <div className="mt-5">
          <VotePathDiagram path={path} isClosed={isClosed} />
          <p className={cn('mt-3 text-sm leading-relaxed text-ink-muted', !isClosed && 'min-h-17 sm:min-h-11.5')}>
            <PathText myVote={myVote} isClosed={isClosed} />
          </p>
        </div>
      )}
    </>
  )
}
