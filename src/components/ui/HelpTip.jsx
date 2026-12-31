import { CircleHelp } from 'lucide-react'
import Tooltip from './Tooltip.jsx'

/** A small "?" that explains a field on hover, keyboard focus or tap. `label` names the field. */
export default function HelpTip({ label, children }) {
  return (
    <Tooltip content={children} showOnTap>
      <button
        type="button"
        aria-label={`הסבר: ${label}`}
        // The pseudo-element makes the small icon easy to tap.
        className="relative grid size-5 place-items-center rounded-full text-ink-muted after:absolute after:-inset-3 hover:text-ink"
      >
        <CircleHelp aria-hidden="true" className="size-4.5" />
      </button>
    </Tooltip>
  )
}
