import { useEffect, useRef, useState } from 'react'
import { TRANSITIONS } from '../../motion/tokens.js'
import Alert from '../ui/Alert.jsx'
import BusyLabel from '../ui/BusyLabel.jsx'
import Button from '../ui/Button.jsx'
import Card from '../ui/Card.jsx'
import HelpTip from '../ui/HelpTip.jsx'
import { CrossFade, SmoothCollapse, SmoothHeight } from '../ui/MotionPrimitives.jsx'
import NameChain from './NameChain.jsx'
import PersonLine from './PersonLine.jsx'

function Independent() {
  return (
    <div className="cursor-default rounded-2xl bg-ink/5 px-4 py-3.5">
      <p className="flex items-center gap-2.5 font-semibold">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-ink-muted" />
        כרגע את/ה מצביע/ה באופן עצמאי
      </p>
      <p className="mt-1 ps-4.5 text-sm leading-relaxed text-ink-muted">
        הקול שלך נספר רק בהצעות שבהן תצביע/י בעצמך. אפשר לבחור נציג למטה בכל רגע.
      </p>
    </div>
  )
}

/** Asks inside the page before cancelling. Focus follows the buttons, so a keyboard user does not lose the place. */
function CancelDelegation({ isCancelling, isLocked, onCancel }) {
  const [isAsking, setIsAsking] = useState(false)
  const [wasAsked, setWasAsked] = useState(false)

  function ask(nextIsAsking) {
    setIsAsking(nextIsAsking)
    setWasAsked(true)
  }

  return (
    <CrossFade id={isAsking ? 'asking' : 'idle'} freeSpace transition={TRANSITIONS.panel} className="mt-4">
      {isAsking ? (
        <div role="group" aria-label="אישור ביטול ההאצלה" className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="basis-full text-sm leading-relaxed">לבטל את ההאצלה? הקול שלך ייספר רק בהצעות שבהן תצביע/י בעצמך.</p>
          <Button autoFocus className="h-11" aria-disabled={isLocked || undefined} aria-busy={isCancelling || undefined} onClick={onCancel}>
            <BusyLabel isBusy={isCancelling}>כן, לבטל</BusyLabel>
          </Button>
          <Button variant="secondary" className="h-11" aria-disabled={isLocked || undefined} onClick={() => !isLocked && ask(false)}>חזרה</Button>
        </div>
      ) : (
        <Button variant="secondary" className="h-11" autoFocus={wasAsked} aria-disabled={isLocked || undefined} onClick={() => !isLocked && ask(true)}>
          ביטול האצלה
        </Button>
      )}
    </CrossFade>
  )
}

function Delegated({ delegate, outgoingChain, ...cancelProps }) {
  const names = ['אתה', ...outgoingChain.map(({ fullName }) => fullName)]
  return (
    <>
      <div className="cursor-default rounded-2xl bg-sky/7 px-4 py-3.5">
        <p className="mb-1.5 text-sm text-ink-muted">הנציג/ה שלך</p>
        <PersonLine person={delegate} />
      </div>
      <div className="mt-4 flex items-start gap-1.5 leading-relaxed">
        {/* The chain can change by itself, when one of the delegates chooses somebody else. */}
        <CrossFade id={names.join()} freeSpace className="min-w-0"><NameChain names={names} /></CrossFade>
        <span className="mt-0.5">
          <HelpTip label="שרשרת ההאצלה">
            אם הנציג שלך לא יצביע בעצמו בהצעה מסוימת, הקול שלך ימשיך אוטומטית לנציג שלו.
          </HelpTip>
        </span>
      </div>
      <CancelDelegation {...cancelProps} />
    </>
  )
}

/** Who represents me. `error` is the message of a cancellation that failed. */
export default function DelegationStatusCard({ delegate, outgoingChain, error, isCancelling, isLocked, onCancel }) {
  const statusRef = useRef(null)
  const wasCancelling = useRef(false)

  // The buttons are gone after a cancellation, so the new status receives the focus they had, unless the
  // member has already moved on to something else.
  useEffect(() => {
    const { activeElement } = document
    const isFocusHere = activeElement === document.body || statusRef.current.contains(activeElement)
    if (wasCancelling.current && !delegate && isFocusHere) statusRef.current.focus({ preventScroll: true })
    wasCancelling.current = isCancelling
  }, [isCancelling, delegate])

  return (
    // On a wide screen the height fits both states, so the list below stays in place when the delegate changes.
    <Card title="מצב ההאצלה שלי" className="h-full lg:min-h-89">
      <div ref={statusRef} tabIndex={-1} role="status" className="rounded-2xl outline-none">
        <SmoothHeight>
          <CrossFade id={delegate?.id ?? 'none'} freeSpace transition={TRANSITIONS.panel}>
            {delegate ? (
              <Delegated delegate={delegate} outgoingChain={outgoingChain} isCancelling={isCancelling} isLocked={isLocked} onCancel={onCancel} />
            ) : <Independent />}
          </CrossFade>
        </SmoothHeight>
      </div>
      <SmoothCollapse open={Boolean(error)}><div className="pt-4"><Alert>{error}</Alert></div></SmoothCollapse>
    </Card>
  )
}
