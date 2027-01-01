import { AnimatePresence, motion } from 'framer-motion'
import { TRANSITIONS } from '../../motion/tokens.js'
import { cn } from '../../utils/cn.js'
import Badge from '../ui/Badge.jsx'
import BusyLabel from '../ui/BusyLabel.jsx'
import Button from '../ui/Button.jsx'
import HelpTip from '../ui/HelpTip.jsx'
import { CrossFade } from '../ui/MotionPrimitives.jsx'
import PersonLine from './PersonLine.jsx'

const FADE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0, pointerEvents: 'none' }, transition: TRANSITIONS.panel }

/**
 * One colleague in the list. Someone who would create a cycle is marked in advance, with a quieter button
 * that can still be pressed: the server then refuses, and its answer shows the exact cycle.
 * `filterKey` changes with the search, and only then the row glides to its new place.
 */
export default function CandidateRow({ candidate, isCurrent, hasDelegate, isPending, isLocked, filterKey, fadesIn, onChoose }) {
  const { fullName, email, wouldCreateCycle } = candidate
  const label = hasDelegate ? 'החלף לנציג זה' : 'בחר כנציג'

  async function handleClick(event) {
    if (isLocked) return
    const button = event.currentTarget
    const row = button.closest('li')
    const isSaved = await onChoose(candidate)
    // The button is replaced by "your delegate", so the row receives its focus. Somebody who has already moved
    // on, for example to the search, keeps theirs.
    if (isSaved && [button, document.body].includes(document.activeElement)) row.focus({ preventScroll: true })
  }

  return (
    <motion.li
      tabIndex={-1}
      layout="position"
      layoutDependency={filterKey}
      initial={fadesIn && { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={TRANSITIONS.panel}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-t border-hairline px-1 py-3 first:border-t-0 focus-visible:-outline-offset-2"
    >
      <PersonLine person={candidate} className={cn('min-w-0 flex-1 basis-56 transition-colors duration-160', wouldCreateCycle && 'text-ink-muted')} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <AnimatePresence initial={false}>
          {wouldCreateCycle && (
            <motion.span {...FADE} className="flex items-center gap-2">
              <Badge tone="amber">יוצר מעגל האצלה</Badge>
              <HelpTip label={`מעגל האצלה עם ${fullName}`}>
                <bdi>{fullName}</bdi> כבר מאציל/ה אליך, ישירות או דרך עובדים אחרים, ולכן הקול היה חוזר אליך במקום להיספר.
              </HelpTip>
            </motion.span>
          )}
        </AnimatePresence>
        {/* The same height for both, so the row does not change when it becomes the delegate. */}
        <CrossFade id={isCurrent ? 'current' : 'choose'} transition={TRANSITIONS.panel} className="min-h-11 items-center justify-items-start sm:justify-items-end">
          {isCurrent ? <Badge tone="emerald">הנציג הנוכחי שלך</Badge> : (
            <Button
              variant={wouldCreateCycle ? 'muted' : 'secondary'}
              className={cn('h-11 min-w-38 px-4', isLocked && 'cursor-progress')}
              aria-label={`${label}: ${fullName}, ${email}`}
              aria-disabled={isLocked || undefined}
              aria-busy={isPending || undefined}
              onClick={handleClick}
            >
              <BusyLabel isBusy={isPending}>
                <CrossFade id={label} transition={TRANSITIONS.panel} className="justify-items-center">{label}</CrossFade>
              </BusyLabel>
            </Button>
          )}
        </CrossFade>
      </div>
    </motion.li>
  )
}
