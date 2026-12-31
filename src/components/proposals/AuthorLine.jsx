import { cn } from '../../utils/cn.js'

/**
 * Who published the proposal, written the same way on the card and on the proposal page.
 * Each <bdi> keeps an English name or department from moving the punctuation around it.
 */
export default function AuthorLine({ name, department, className }) {
  return (
    <p className={cn('min-w-0 wrap-anywhere text-ink-muted', className)}>
      הוצעה על ידי: <bdi className="font-medium text-ink">{name}</bdi>
      {department && <> · <bdi>{department}</bdi></>}
    </p>
  )
}
