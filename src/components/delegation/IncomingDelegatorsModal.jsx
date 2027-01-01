import { AnimatePresence, motion } from 'framer-motion'
import { TRANSITIONS } from '../../motion/tokens.js'
import AnimatedNumber from '../ui/AnimatedNumber.jsx'
import Badge from '../ui/Badge.jsx'
import HelpTip from '../ui/HelpTip.jsx'
import LiveBadge from '../ui/LiveBadge.jsx'
import Modal from '../ui/Modal.jsx'
import { SmoothCollapse } from '../ui/MotionPrimitives.jsx'
import PersonLine from './PersonLine.jsx'

/** Who chose me. It shows the same live data as the card behind it, so an open list also updates by itself. */
export default function IncomingDelegatorsModal({ delegators, isLive, open, onOpenChange }) {
  return (
    <Modal focusDialog open={open} onOpenChange={onOpenChange} title="עובדים שבחרו בך כנציג" description="רשימה זו גלויה לך בלבד." className="max-w-lg">
      <div className="-mt-2 mb-3"><LiveBadge isLive={isLive} label="מתעדכן אוטומטית" /></div>
      <SmoothCollapse open={delegators.length === 0}>
        <p className="rounded-2xl bg-ink/5 px-4 py-6 text-center leading-relaxed text-ink-muted">
          עדיין לא נבחרת כנציג על ידי עובדים אחרים ב-AirFlow.
        </p>
      </SmoothCollapse>
      <ul className="scroll-slim -me-3.5 max-h-[min(26rem,55dvh)]">
        <AnimatePresence initial={false}>
          {delegators.map((person) => (
            <motion.li
              key={person.id}
              // A row opens and closes its place, so the other rows glide when somebody joins or leaves.
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0, pointerEvents: 'none' }}
              transition={TRANSITIONS.panel}
              className="group overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-ink/10 py-3 group-first:border-t-0">
                <PersonLine person={person} className="min-w-0" />
                <AnimatePresence initial={false}>
                  {person.transitiveBehindCount > 0 && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, pointerEvents: 'none' }}
                      transition={TRANSITIONS.panel}
                      className="flex items-center gap-2 pe-2"
                    >
                      <Badge tone="sky">
                        <bdi dir="ltr">+<AnimatedNumber value={person.transitiveBehindCount} transition={TRANSITIONS.status} /></bdi> בשרשרת
                      </Badge>
                      <HelpTip label={`קולות נוספים דרך ${person.fullName}`}>
                        עובדים נוספים האצילו את הקול שלהם ל<bdi>{person.fullName}</bdi>, ולכן גם הקולות שלהם מגיעים אליך.
                      </HelpTip>
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </Modal>
  )
}
