import Card from '../ui/Card.jsx'
import Skeleton from '../ui/Skeleton.jsx'

function TitleSkeleton() {
  return (
    <div className="mb-5 border-b border-hairline pb-4">
      <Skeleton className="h-7 w-32" />
    </div>
  )
}

/** The shapes and sizes of an open proposal, so the real page takes their place without a jump. */
export default function ProposalPageSkeleton() {
  return (
    <div role="status" className="grid items-start gap-6 lg:grid-cols-[1fr_20rem] lg:grid-rows-[auto_1fr]">
      <span className="sr-only">טוענים את ההצעה…</span>
      <Card className="sm:p-8">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="mt-4 h-10 w-3/4" />
        <Skeleton className="mt-3 h-5 w-52" />
        <Skeleton className="mt-7 h-7 w-full" />
        <Skeleton className="mt-2 h-7 w-2/3" />
      </Card>
      <Card className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <TitleSkeleton />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="mt-7 h-52 w-full" />
        <Skeleton className="mt-6 h-12 w-full" />
      </Card>
      <div className="min-w-0 space-y-6">
        <Card>
          <TitleSkeleton />
          <Skeleton className="h-30 rounded-2xl sm:h-25" />
          <div className="mt-4 mb-13 grid grid-cols-2 gap-3 sm:mb-10">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        </Card>
        <Card>
          <TitleSkeleton />
          <div className="grid items-center gap-x-8 gap-y-6 sm:grid-cols-[auto_1fr]">
            <Skeleton className="skeleton-ring mx-auto size-52 rounded-full" />
            <div>
              <Skeleton className="mb-3 h-5" />
              {['FOR', 'AGAINST', 'NOT_COUNTED'].map((row) => (
                <div key={row} className="grid h-12 items-center border-t border-hairline"><Skeleton className="h-6" /></div>
              ))}
            </div>
          </div>
          <div className="mt-5 border-t border-hairline pt-4"><Skeleton className="h-5 w-40" /></div>
        </Card>
      </div>
    </div>
  )
}
