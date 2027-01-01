import Badge from '../ui/Badge.jsx'

/** One colleague. The email tells apart two people with the same name and department. */
export default function PersonLine({ person: { fullName, department, email }, className }) {
  return (
    <div className={className}>
      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <bdi className="font-semibold">{fullName}</bdi>{' '}
        {department && <Badge><bdi>{department}</bdi></Badge>}
      </p>
      <p className="mt-0.5 text-sm text-ink-muted"><bdi dir="ltr" className="wrap-anywhere">{email}</bdi></p>
    </div>
  )
}
