import { useId } from 'react'
import { cn } from '../../utils/cn.js'
import FieldMark from './FieldMark.jsx'
import FieldMessage from './FieldMessage.jsx'

/** Controlled text of several lines, with the same look and props as Input. */
export default function TextArea({ label, hint, error, isValid = false, className, ...props }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-sm font-medium">
        {label}
        {hint && <span className="font-normal text-ink-muted">{hint}</span>}
      </label>
      <div
        className={cn(
          'relative rounded-xl border bg-porcelain transition-[border-color] duration-200',
          error
            ? 'border-crimson focus-within:shadow-[0_0_0_4px_rgb(220_38_38/0.16)]'
            : 'border-field hover:border-ink/70 focus-within:border-sky focus-within:shadow-[0_0_0_4px_rgb(2_132_199/0.14)]',
        )}
      >
        <textarea
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-message` : undefined}
          className="block min-h-36 w-full resize-y rounded-xl bg-transparent py-3 ps-3.5 pe-11 text-base leading-relaxed outline-none placeholder:text-ink-muted"
          {...props}
        />
        <span className="absolute end-3.5 top-3.5"><FieldMark status={error ? 'invalid' : isValid && 'valid'} /></span>
      </div>
      <FieldMessage id={`${id}-message`} error={error} />
    </div>
  )
}
