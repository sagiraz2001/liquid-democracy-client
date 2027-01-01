import { useState } from 'react'
import { TRANSITIONS } from '../../motion/tokens.js'
import AnimatedNumber from '../ui/AnimatedNumber.jsx'
import Button from '../ui/Button.jsx'
import Card from '../ui/Card.jsx'
import HelpTip from '../ui/HelpTip.jsx'
import LiveBadge from '../ui/LiveBadge.jsx'
import { CrossFade } from '../ui/MotionPrimitives.jsx'
import IncomingDelegatorsModal from './IncomingDelegatorsModal.jsx'

function Metric({ value, label, help }) {
  return (
    <div className="flex items-center gap-4">
      <span className="min-w-12 text-4xl leading-none font-semibold"><AnimatedNumber value={value} transition={TRANSITIONS.status} /></span>
      <CrossFade id={label} freeSpace className="leading-snug text-ink-muted"><p>{label}</p></CrossFade>
      {help}
    </div>
  )
}

/** How many votes are entrusted to me. Only numbers here; the names are in the dialog. `isLive` is null until it is known. */
export default function DelegationPowerCard({ incoming, isLive }) {
  const [isListOpen, setIsListOpen] = useState(false)
  const { directCount, totalDelegatedCount, directDelegators } = incoming
  return (
    <Card
      title="כוח ההצבעה שמופקד אצלך"
      className="flex h-full flex-col"
      aside={(
        <div role="status">
          <CrossFade id={String(isLive)} className="justify-items-end whitespace-nowrap *:flex">
            {isLive !== null && <LiveBadge isLive={isLive} label="מתעדכן בזמן אמת" />}
          </CrossFade>
        </div>
      )}
    >
      <div className="space-y-5">
        <Metric value={directCount} label={directCount === 1 ? 'עובד/ת אחד/ת בחר/ה בך ישירות' : 'עובדים בחרו בך ישירות'} />
        <Metric
          value={totalDelegatedCount}
          label={totalDelegatedCount === 1 ? 'קול מואצל בסך הכול' : 'קולות מואצלים בסך הכול (כולל שרשראות)'}
          help={(
            <HelpTip label="קולות מואצלים">
              אם הצבעת ישירות בהצעה פתוחה, הקול שלך ושל כל מי שמאציל אליך בשרשרת (שלא הצביע בעצמו) נספרים יחד.
              כשתצביע/י ישירות, עובדים שקולם נספר דרכך יראו במסלול הקול שלהם את הבחירה שנספרה עבורם.
            </HelpTip>
          )}
        />
      </div>
      <div className="mt-auto pt-6">
        <Button variant="secondary" aria-haspopup="dialog" className="h-11" onClick={() => setIsListOpen(true)}>
          צפייה ברשימת המאצילים <span className="text-ink-muted tabular-nums">({directCount})</span>
        </Button>
      </div>
      <IncomingDelegatorsModal delegators={directDelegators} isLive={isLive} open={isListOpen} onOpenChange={setIsListOpen} />
    </Card>
  )
}
