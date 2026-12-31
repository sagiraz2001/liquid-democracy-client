import { getStatus } from '../../constants/proposals.js'
import { cn } from '../../utils/cn.js'
import Badge from '../ui/Badge.jsx'

export default function StatusBadge({ status }) {
  const { label, tone, color } = getStatus(status)
  return (
    <Badge tone={tone}>
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', color)} />
      {label}
    </Badge>
  )
}
