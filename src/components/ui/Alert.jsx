import { CircleAlert } from 'lucide-react'
import { cn } from '../../utils/cn.js'

/** Error message for a whole form or section. `action` is an optional button. */
export default function Alert({ className, action, children }) {
  return (
    <div
      role="alert"
      className={cn('flex flex-wrap items-center gap-3 rounded-xl border border-crimson/30 bg-crimson-soft px-4 py-3 text-crimson-ink', className)}
    >
      <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
      <p className="flex-1">{children}</p>
      {action}
    </div>
  )
}
