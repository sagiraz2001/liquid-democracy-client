import Badge from './Badge.jsx'

/** Says that the numbers beside it update by themselves. With no live connection it is calm and has no dot. */
export default function LiveBadge({ isLive, label }) {
  if (!isLive) return <Badge>עדכון אוטומטי</Badge>
  return (
    <Badge tone="emerald">
      <span aria-hidden="true" className="size-2 animate-live rounded-full bg-emerald motion-reduce:animate-none" />
      {label}
    </Badge>
  )
}
