import Card from '../ui/Card.jsx'
import Skeleton from '../ui/Skeleton.jsx'

function TitleSkeleton() {
  return <div className="mb-5 border-b border-hairline pb-4"><Skeleton className="h-7 w-44" /></div>
}

/** The shapes and sizes of the three cards, so the real ones take their place without a jump. */
export default function DelegationPageSkeleton() {
  return (
    <div role="status" className="grid gap-6 lg:grid-cols-2">
      <span className="sr-only">טוענים את פרטי ההאצלה…</span>
      <Card className="lg:min-h-89">
        <TitleSkeleton />
        <Skeleton className="h-27 rounded-2xl sm:h-20" />
      </Card>
      <Card>
        <TitleSkeleton />
        <Skeleton className="h-9 w-56" />
        <Skeleton className="mt-5 h-9 w-72 max-w-full" />
        <Skeleton className="mt-6 h-11 w-60 rounded-xl" />
      </Card>
      <Card className="lg:col-span-2">
        <TitleSkeleton />
        <div className="grid gap-4 md:grid-cols-[1fr_17rem]">
          <Skeleton className="mt-6.5 h-12 rounded-xl" />
          <Skeleton className="mt-6.5 h-12 rounded-xl" />
        </div>
        <Skeleton className="mt-4 mb-1 h-5 w-32" />
        {[1, 2, 3, 4, 5, 6, 7].map((row) => (
          <div key={row} className="border-t border-hairline py-3 first-of-type:border-t-0"><Skeleton className="h-13" /></div>
        ))}
      </Card>
    </div>
  )
}
