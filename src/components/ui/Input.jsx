import { useId, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Eye, EyeOff, X } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import FieldMark from './FieldMark.jsx'
import FieldMessage from './FieldMessage.jsx'
import { PRESSED, TRANSITIONS } from '../../motion/tokens.js'

/**
 * Controlled text input. type="password" adds a show/hide button.
 * `success` is a green confirmation under the field; an `error` replaces it.
 * `messageClassName` can reserve more lines for the message, and `hasMessage={false}` leaves out its space.
 * `onClear` adds a button that empties the field, while it is not empty.
 * `describedById` is the id of extra help rendered elsewhere, such as PasswordRequirements.
 */
export default function Input({ label, hint, describedById, icon: Icon, error, success, isValid = false, type = 'text', className, messageClassName, hasMessage = true, onClear, ...props }) {
  const id = useId()
  const inputRef = useRef(null)
  const [isRevealed, setIsRevealed] = useState(false)
  const isPassword = type === 'password'
  const inputType = isPassword && isRevealed ? 'text' : type
  const descriptionIds = [(error || success) && `${id}-message`, describedById].filter(Boolean).join(' ')
  const status = error ? 'invalid' : isValid && 'valid'
  const ToggleIcon = isRevealed ? EyeOff : Eye

  // React copies a controlled value into the HTML `value` attribute, so a typed password would be
  // readable in the page's HTML. The field itself keeps its value without the attribute.
  // The microtask runs after React has finished the whole input event, which writes it once more.
  useLayoutEffect(() => {
    if (isPassword) queueMicrotask(() => inputRef.current?.removeAttribute('value'))
  })

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between text-sm font-medium">
        {label}
        {hint && <span className="font-normal text-ink-muted">{hint}</span>}
      </label>
      <div
        className={cn(
          'group relative flex h-12 items-center short:h-11 gap-3 overflow-hidden rounded-xl border bg-porcelain px-3.5',
          'outline-4 outline-transparent transition-colors duration-160',
          error
            ? 'border-crimson focus-within:outline-crimson/16'
            : 'border-field hover:border-ink/70 focus-within:border-sky focus-within:outline-sky/14',
        )}
      >
        {Icon && (
          <Icon
            aria-hidden="true"
            className="size-4.5 shrink-0 text-ink-muted transition-colors duration-160 group-focus-within:text-sky"
          />
        )}
        <input
          ref={inputRef}
          id={id}
          type={inputType}
          aria-invalid={Boolean(error)}
          aria-describedby={descriptionIds || undefined}
          className="h-full w-0 min-w-0 flex-1 bg-transparent text-right text-base outline-none placeholder:text-ink-muted"
          {...props}
        />
        <FieldMark status={status} />
        {onClear && (
          <AnimatePresence initial={false}>
            {props.value && (
              <motion.button
                type="button"
                onClick={() => {
                  onClear()
                  inputRef.current.focus()
                }}
                aria-label={`ניקוי ${label}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, pointerEvents: 'none' }}
                whileTap={PRESSED}
                transition={TRANSITIONS.press}
                className="relative -me-1.5 grid size-9 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors duration-160 after:absolute after:-inset-1 hover:bg-ink/6 hover:text-ink focus-visible:outline-offset-0"
              >
                <X aria-hidden="true" className="size-4.5" />
              </motion.button>
            )}
          </AnimatePresence>
        )}
        {isPassword && (
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()} // Keeps the focus in the text field.
            onClick={() => setIsRevealed(!isRevealed)}
            aria-label={isRevealed ? `הסתרת ${label}` : `הצגת ${label}`}
            className="-me-1.5 grid size-9 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors duration-160 hover:bg-ink/6 hover:text-ink focus-visible:outline-offset-0"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isRevealed ? 'hide' : 'show'}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.08 } }}
                transition={TRANSITIONS.press}
              >
                <ToggleIcon aria-hidden="true" className="size-4.5" />
              </motion.span>
            </AnimatePresence>
          </button>
        )}
      </div>
      {hasMessage && <FieldMessage id={`${id}-message`} error={error} success={success} className={messageClassName} />}
    </div>
  )
}
