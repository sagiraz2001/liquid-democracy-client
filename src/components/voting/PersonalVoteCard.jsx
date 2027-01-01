import { AnimatePresence, motion } from 'framer-motion'
import { CircleAlert, LoaderCircle, Lock, Undo2 } from 'lucide-react'
import { TRANSITIONS } from '../../motion/tokens.js'
import Button from '../ui/Button.jsx'
import Card from '../ui/Card.jsx'
import HelpTip from '../ui/HelpTip.jsx'
import { CrossFade } from '../ui/MotionPrimitives.jsx'
import MyVoteState, { getVoteStateKey } from './MyVoteState.jsx'
import VoteButton from './VoteButton.jsx'

const ENTER = { initial: { opacity: 0, y: -4 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -4 }, transition: TRANSITIONS.panel }

/** The result of the last action. An error is announced at once. */
function VoteMessage({ error, notice }) {
  const text = error || notice
  return (
    <AnimatePresence initial={false} mode="wait">
      {text && (
        <motion.p
          key={text}
          {...ENTER}
          role={error ? 'alert' : 'status'}
          className={error ? 'flex items-start gap-2 text-crimson-ink' : 'text-ink-muted'}
        >
          {error && <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />}
          {text}
        </motion.p>
      )}
    </AnimatePresence>
  )
}

function OpenVoting({ myVote, voting }) {
  const { pending, error, notice, vote, cancel } = voting
  const hasVoted = myVote.status === 'VOTED_DIRECT'
  return (
    <>
      <div role="status">
        <CrossFade id={getVoteStateKey(myVote)} y={-4} transition={TRANSITIONS.panel}>
          <MyVoteState myVote={myVote} isClosed={false} />
        </CrossFade>
      </div>
      <div role="group" aria-label="בחירת ההצבעה" className="mt-4 grid grid-cols-2 gap-3">
        {['FOR', 'AGAINST'].map((choice) => (
          <VoteButton
            key={choice}
            choice={choice}
            isSelected={hasVoted && myVote.choice === choice}
            isPending={pending === choice}
            isLocked={pending !== null}
            onClick={() => !(hasVoted && myVote.choice === choice) && vote(choice)}
          />
        ))}
      </div>
      {/* The row is always there, so the cancel button comes and goes without moving the page. */}
      <div className="relative mt-2 -mb-3 flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 sm:min-h-11">
        {/* popLayout: the leaving button gives its place to the message at once. */}
        <AnimatePresence initial={false} mode="popLayout">
          {hasVoted && (
            <motion.div key="cancel" {...ENTER} className="flex items-center gap-1.5">
              <Button variant="ghostRose" className="h-11 px-3" aria-disabled={pending !== null || undefined} aria-busy={pending === 'CANCEL' || undefined} onClick={cancel}>
                {pending === 'CANCEL'
                  ? <LoaderCircle aria-hidden="true" className="size-4.5 animate-spin motion-reduce:animate-none" />
                  : <Undo2 aria-hidden="true" className="size-4.5" />}
                ביטול ההצבעה האישית
              </Button>
              <HelpTip label="ביטול ההצבעה האישית">
                {myVote.overrodeDelegation
                  ? 'ביטול ההצבעה האישית יחזיר את קולך אוטומטית לנציג שלך בהצעה זו.'
                  : 'ביטול ההצבעה מסיר את הבחירה האישית שלך — הקול יחזור למצב \'טרם נספר\'.'}
              </HelpTip>
              {myVote.overrodeDelegation && <span className="ms-1 text-sm text-ink-muted max-sm:hidden">הקול יחזור לנציג שלך</span>}
            </motion.div>
          )}
          {myVote.status === 'VOTED_DELEGATED' && !error && !notice && (
            <motion.p key="cue" {...ENTER} className="text-sm leading-relaxed text-ink-muted max-sm:pb-2.5">
              רוצה להכריע בעצמך? הצבעה אישית תגבר על הנציג בהצעה זו בלבד.
            </motion.p>
          )}
        </AnimatePresence>
        <VoteMessage error={error} notice={notice} />
      </div>
    </>
  )
}

function ClosedVoting({ myVote, error }) {
  return (
    <>
      <MyVoteState myVote={myVote} isClosed />
      <p className="mt-4 flex gap-2 text-sm leading-relaxed text-ink-muted">
        <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        מועד ההצבעה הסתיים והקולות נעולים.
      </p>
      {/* Someone who voted a moment too late still sees why the choice was not accepted. */}
      {error && <div className="mt-3"><VoteMessage error={error} /></div>}
    </>
  )
}

/** The member's own vote. Only an open proposal has voting buttons. `voting` comes from useVote. */
export default function PersonalVoteCard({ status, myVote, voting }) {
  return (
    <Card
      title="הקול שלי"
      help={<HelpTip label="הקול שלי">ניתן להצביע בעד או נגד, לשנות בחירה או לבטל אותה בכל רגע כל עוד ההצבעה פתוחה.</HelpTip>}
    >
      <CrossFade id={status}>
        {status === 'SCHEDULED' && (
          <p className="max-w-[65ch] leading-relaxed text-ink-muted">
            ההצבעה טרם נפתחה. ניתן לקרוא את ההצעה כעת, ואפשרויות ההצבעה ייפתחו אוטומטית עם תחילת ההצבעה.
          </p>
        )}
        {status === 'OPEN' && <OpenVoting myVote={myVote} voting={voting} />}
        {status === 'CLOSED' && <ClosedVoting myVote={myVote} error={voting.error} />}
      </CrossFade>
    </Card>
  )
}
