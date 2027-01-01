import { useId, useRef, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import { CONTROL_CLASS, IDLE_CLASS } from './controlStyles.js'
import FieldMark from './FieldMark.jsx'
import FieldMessage from './FieldMessage.jsx'
import { TRANSITIONS } from '../../motion/tokens.js'

/**
 * Accessible replacement for the native select element. `options` is a list of strings.
 * `hint` is a short explanation beside the label, and `help` an optional <HelpTip>.
 * With `error` ('' when valid) the space for its message is always reserved. `onBlur` is called when
 * the list closes without a choice. `name` lets a form focus the field.
 * Focus stays on the list, and `activeIndex` marks the option the keyboard is on.
 */
export default function DropdownSelect({
  label, hint, icon: Icon, options, value, onChange, placeholder, isValid = false, className,
  name, error, onBlur, help,
}) {
  const id = useId()
  const listRef = useRef(null)
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  function handleOpenChange(open) {
    if (open) {
      setActiveIndex(Math.max(0, options.indexOf(value)))
    } else {
      onBlur?.()
    }
    setIsOpen(open)
  }

  function choose(option) {
    onChange(option)
    setIsOpen(false)
  }

  function moveTo(index) {
    setActiveIndex(index)
    document.getElementById(`${id}-option-${index}`)?.scrollIntoView?.({ block: 'nearest' })
  }

  function handleListKeyDown(event) {
    const lastIndex = options.length - 1
    if (event.key === 'ArrowDown') moveTo(Math.min(lastIndex, activeIndex + 1))
    else if (event.key === 'ArrowUp') moveTo(Math.max(0, activeIndex - 1))
    else if (event.key === 'Home') moveTo(0)
    else if (event.key === 'End') moveTo(lastIndex)
    else if (event.key === 'Enter' || event.key === ' ') choose(options[activeIndex])
    else if (event.key === 'Tab') handleOpenChange(false)
    else return // Other keys, including Escape, keep their normal behaviour (Radix closes on Escape).
    event.preventDefault()
  }

  function handleTriggerKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      handleOpenChange(true)
    }
  }

  return (
    <div className={className}>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="flex items-center gap-1.5">
          <span id={`${id}-label`} className="font-medium">{label}</span>
          {help}
        </span>
        {hint && <span id={`${id}-hint`} className="text-xs text-ink-muted">{hint}</span>}
      </div>
      <Popover.Root open={isOpen} onOpenChange={handleOpenChange}>
        <Popover.Trigger
          aria-haspopup="listbox"
          aria-labelledby={`${id}-label ${id}-value`}
          aria-describedby={[hint && `${id}-hint`, error && `${id}-message`].filter(Boolean).join(' ') || undefined}
          aria-invalid={error ? true : undefined}
          name={name}
          onKeyDown={handleTriggerKeyDown}
          className={cn(
            CONTROL_CLASS,
            IDLE_CLASS,
            'group flex h-12 w-full short:h-11 items-center gap-3 rounded-xl border-field px-3.5 text-start not-disabled:hover:border-ink',
            // The ring of the open list fades in, like the lift of every control.
            'before:pointer-events-none before:absolute before:-inset-px before:rounded-[inherit] before:opacity-0 before:outline-4 before:outline-sky/14 before:transition-opacity before:duration-160',
            'data-[state=open]:border-sky data-[state=open]:before:opacity-100',
            error && 'border-crimson not-disabled:hover:border-crimson',
          )}
        >
          {Icon && <Icon aria-hidden="true" className="size-4.5 shrink-0 text-ink-muted transition-colors duration-160 group-hover:text-sky-ink" />}
          <span id={`${id}-value`} className={cn('flex-1 truncate', !value && 'text-ink-muted')}>
            {value || placeholder}
          </span>
          <FieldMark status={error ? 'invalid' : isValid && 'valid'} />
          <motion.span aria-hidden="true" animate={{ rotate: isOpen ? 180 : 0 }} transition={TRANSITIONS.panel}>
            <ChevronDown className="size-4.5 text-ink-muted transition-colors duration-160 group-hover:text-sky-ink" />
          </motion.span>
        </Popover.Trigger>

        <AnimatePresence>
          {isOpen && (
            <Popover.Portal forceMount>
              <Popover.Content
                asChild
                forceMount
                ref={listRef}
                role="listbox"
                tabIndex={0}
                aria-labelledby={`${id}-label`}
                aria-activedescendant={`${id}-option-${activeIndex}`}
                sideOffset={8}
                collisionPadding={12}
                onOpenAutoFocus={(event) => {
                  event.preventDefault()
                  listRef.current?.focus({ preventScroll: true })
                }}
                onKeyDown={handleListKeyDown}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -4, transition: TRANSITIONS.readout }}
                  transition={TRANSITIONS.popover}
                  style={{ transformOrigin: 'var(--radix-popover-content-transform-origin)' }}
                  className="glass z-50 max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) overflow-y-auto rounded-2xl p-1.5 outline-none"
                >
                  {options.map((option, index) => (
                    <div
                      key={option}
                      id={`${id}-option-${index}`}
                      role="option"
                      aria-selected={option === value}
                      onPointerMove={() => setActiveIndex(index)}
                      onClick={() => choose(option)}
                      className={cn(
                        'flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 py-2 transition-colors duration-150',
                        index === activeIndex && 'bg-sky/12',
                      )}
                    >
                      <span className={cn(option === value && 'font-semibold')}>{option}</span>
                      {option === value && (
                        <motion.span
                          aria-hidden="true"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={TRANSITIONS.panel}
                          className="text-sky-ink"
                        >
                          <Check className="size-4.5" />
                        </motion.span>
                      )}
                    </div>
                  ))}
                </motion.div>
              </Popover.Content>
            </Popover.Portal>
          )}
        </AnimatePresence>
      </Popover.Root>
      {error !== undefined && <FieldMessage id={`${id}-message`} error={error} />}
    </div>
  )
}
