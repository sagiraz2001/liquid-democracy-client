import { cn } from '../../utils/cn.js'

/** A grey shape in the place of content that is still loading. Give it the size of that content. */
export default function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn('skeleton rounded-lg', className)} />
}
