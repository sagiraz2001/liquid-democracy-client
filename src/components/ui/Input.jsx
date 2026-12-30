import { useId, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import { SmoothCollapse, springs } from './MotionPrimitives.jsx'
import ValidMark from './ValidMark.jsx'

/**
 * Controlled text input. type="password" adds a show/hide button.
 * `describedById` is the id of extra help rendered elsewhere, such as PasswordRequirements.
 */
export default function Input({ label, hint, describedById, icon: Icon, error, isValid = false, type = 'text', className, ...props }) {
  const id = useId()
  const [isRevealed, setIsRevealed] = useState(false)
  const isPassword = type === 'password'
  const inputType = isPassword && isRevealed ? 'text' : type
  const descriptionIds = [error && `${id}-error`, describedById].filter(Boolean).join(' ')
  const ToggleIcon = isRevealed ? EyeOff : Eye

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-sm font-medium">
        {label}
        {hint && <span className="font-normal text-ink-muted">{hint}</span>}
      </label>
      <div
        className={cn(
          'group relative flex h-12 items-center gap-3 overflow-hidden rounded-xl border bg-porcelain px-3.5',
          'transition-[border-color,box-shadow] duration-200',
          'focus-within:border-sky focus-within:shadow-[0_0_0_4px_rgb(2_132_199/0.14)]',
          error ? 'border-crimson' : 'border-field hover:border-ink/70',
        )}
      >
        {Icon && (
          <Icon
            aria-hidden="true"
            className="size-4.5 shrink-0 text-ink-muted transition-colors duration-200 group-focus-within:text-sky"
          />
        )}
        <input
          id={id}
          type={inputType}
          aria-invalid={Boolean(error)}
          aria-describedby={descriptionIds || undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-right text-base outline-none placeholder:text-ink-muted/80"
          {...props}
        />
        <ValidMark show={isValid} />
        {isPassword && (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()} // Keeps the focus in the text field.
            onClick={() => setIsRevealed(!isRevealed)}
            aria-label={isRevealed ? `הסתרת ${label}` : `הצגת ${label}`}
            className="-me-1.5 grid size-9 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-ink/6 hover:text-ink focus-visible:outline-offset-0"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isRevealed ? 'hide' : 'show'}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.08 } }}
                transition={springs.press}
              >
                <ToggleIcon aria-hidden="true" className="size-4.5" />
              </motion.span>
            </AnimatePresence>
          </button>
        )}
      </div>
      <SmoothCollapse open={Boolean(error)}>
        <p id={`${id}-error`} className="pt-1.5 text-sm text-crimson-ink">{error}</p>
      </SmoothCollapse>
    </div>
  )
}
