import { cn } from '../../utils/cn.js'

/**
 * Instrument panel: porcelain surface, hairline border, optional header row. `help` is an optional
 * <HelpTip> beside the title, and `aside` is shown at the end of the header.
 */
export default function Card({ title, icon: Icon, help, aside, className, children }) {
  return (
    <section className={cn('rounded-2xl border border-hairline bg-porcelain p-5 sm:p-6', className)}>
      {title && (
        <header className="mb-5 flex items-center justify-between gap-3 border-b border-hairline pb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">{title}</h2>
            {help}
          </div>
          {aside}
          {Icon && <Icon aria-hidden="true" className="size-5 text-sky" />}
        </header>
      )}
      {children}
    </section>
  )
}
