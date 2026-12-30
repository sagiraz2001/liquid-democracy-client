import { LOGO_PATH } from '../../constants/brand.js'
import { cn } from '../../utils/cn.js'

/**
 * The logo already has its own frame, so do not add a border or background around it.
 * The PNG has an empty margin of about 13% on each side. Scaling the image inside a clipped
 * box hides it, so `className="size-13"` gives a visible logo of exactly that size.
 */
export default function AirFlowEmblem({ className }) {
  return (
    <span className={cn('block size-9 shrink-0 overflow-hidden', className)}>
      {/* Empty alt: the brand name always appears as text (or aria-label) beside the logo. */}
      <img src={LOGO_PATH} alt="" width="256" height="256" draggable="false" className="size-full scale-136 object-contain" />
    </span>
  )
}
