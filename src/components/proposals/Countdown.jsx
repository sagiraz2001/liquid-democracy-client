import { cn } from '../../utils/cn.js'
import { DAY, formatDuration } from '../../utils/dateFormat.js'
import { useServerNow } from '../../utils/serverClock.js'

/** Time left until `until` (ISO text). At zero the page asks the server for the new status. */
export default function Countdown({ until, className }) {
  const left = Date.parse(until) - useServerNow()
  if (left <= 0) return <span className={className}>מתעדכן…</span>
  return (
    <span role="timer" className={cn('tabular-nums', left < DAY && 'inline-block font-mono', className)}>
      {formatDuration(left)}
    </span>
  )
}
