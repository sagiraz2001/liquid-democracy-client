import { motion } from 'framer-motion'
import { Check, LoaderCircle, ThumbsDown, ThumbsUp } from 'lucide-react'
import { VOTES } from '../../constants/votes.js'
import { PRESSED, TRANSITIONS } from '../../motion/tokens.js'
import { cn } from '../../utils/cn.js'
import { CONTROL_CLASS, IDLE_CLASS } from '../ui/controlStyles.js'
import { CrossFade } from '../ui/MotionPrimitives.jsx'

const STYLES = {
  FOR: {
    icon: ThumbsUp,
    idle: 'not-disabled:hover:border-emerald not-disabled:hover:bg-emerald/8 not-disabled:hover:text-emerald-ink',
    selected: 'border-emerald inset-ring-1 inset-ring-emerald bg-emerald/10 text-emerald-ink hover:bg-emerald/14',
  },
  AGAINST: {
    icon: ThumbsDown,
    idle: 'not-disabled:hover:border-rose not-disabled:hover:bg-rose/6 not-disabled:hover:text-rose',
    selected: 'border-rose inset-ring-1 inset-ring-rose bg-rose/8 text-rose hover:bg-rose/12',
  },
}

/**
 * For or Against. While a request is on its way the buttons ignore clicks but stay focusable,
 * so a keyboard user does not lose the place. The icon has a fixed space, so nothing changes size.
 */
export default function VoteButton({ choice, isSelected, isPending, isLocked, onClick }) {
  const { icon, idle, selected } = STYLES[choice]
  const iconName = isPending ? 'pending' : isSelected ? 'selected' : 'idle'
  const Icon = { pending: LoaderCircle, selected: Check, idle: icon }[iconName]
  return (
    <motion.button
      type="button"
      aria-pressed={isSelected}
      aria-disabled={isLocked || undefined}
      aria-busy={isPending || undefined}
      whileTap={isLocked ? undefined : PRESSED}
      transition={TRANSITIONS.tap}
      onClick={onClick}
      className={cn(
        CONTROL_CLASS,
        'flex h-14 items-center justify-center gap-2.5 rounded-xl text-lg font-semibold',
        isSelected ? selected : cn(IDLE_CLASS, idle),
        // While busy it does not answer the mouse either.
        isLocked && 'cursor-progress not-disabled:hover:after:opacity-0',
        isLocked && !isSelected && 'not-disabled:hover:border-hairline not-disabled:hover:bg-porcelain not-disabled:hover:text-ink',
      )}
    >
      <CrossFade id={iconName} transition={TRANSITIONS.select} className="size-5">
        <Icon aria-hidden="true" strokeWidth={isSelected ? 3 : 2} className={cn('size-5', isPending && 'animate-spin motion-reduce:animate-none')} />
      </CrossFade>
      {VOTES[choice].label}
    </motion.button>
  )
}
