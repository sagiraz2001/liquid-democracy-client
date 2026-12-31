import { CircleHelp } from 'lucide-react'
import Tooltip from './Tooltip.jsx'

/** A small "?" that explains a field on hover, keyboard focus or tap. `label` names the field. */
export default function HelpTip({ label, children }) {
  return (
    <Tooltip content={children} showOnTap>
      <button
        type="button"
        aria-label={`הסבר: ${label}`}
        // The pseudo-element makes the small icon easy to tap. The margin keeps the hover surface out of the layout.
        className="relative -m-1 grid size-7 place-items-center rounded-lg text-ink-muted transition-colors duration-160 after:absolute after:-inset-2 hover:bg-ink/7 hover:text-ink"
      >
        <CircleHelp aria-hidden="true" className="size-4.5" />
      </button>
    </Tooltip>
  )
}
