import { cn } from '../../utils/cn.js'

/** Instrument panel: porcelain surface, hairline border, optional header row. */
export default function Card({ title, icon: Icon, className, children }) {
  return (
    <section className={cn('rounded-2xl border border-hairline bg-porcelain p-5 sm:p-6', className)}>
      {title && (
        <header className="mb-5 flex items-center justify-between border-b border-hairline pb-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          {Icon && <Icon aria-hidden="true" className="size-5 text-sky" />}
        </header>
      )}
      {children}
    </section>
  )
}
