import { useId, useRef, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import { springs } from './MotionPrimitives.jsx'
import ValidMark from './ValidMark.jsx'

/**
 * Accessible replacement for the native select element. `options` is a list of strings.
 * Focus stays on the list, and `activeIndex` marks the option the keyboard is on.
 */
export default function DropdownSelect({
  label, hint, icon: Icon, options, value, onChange, placeholder, isValid = false, className,
}) {
  const id = useId()
  const listRef = useRef(null)
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  function handleOpenChange(open) {
    if (open) {
      setActiveIndex(Math.max(0, options.indexOf(value)))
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
    else if (event.key === 'Tab') setIsOpen(false)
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
      <span id={`${id}-label`} className="mb-1.5 flex items-baseline justify-between text-sm font-medium">
        {label}
        {hint && <span className="font-normal text-ink-muted">{hint}</span>}
      </span>
      <Popover.Root open={isOpen} onOpenChange={handleOpenChange}>
        <Popover.Trigger
          aria-haspopup="listbox"
          aria-labelledby={`${id}-label ${id}-value`}
          onKeyDown={handleTriggerKeyDown}
          className={cn(
            'flex h-12 w-full items-center gap-3 rounded-xl border border-field bg-porcelain px-3.5 text-start',
            'transition-[border-color,box-shadow] duration-200 hover:border-ink/70 focus-visible:outline-none',
            'focus-visible:border-sky focus-visible:shadow-[0_0_0_4px_rgb(2_132_199/0.14)]',
            'data-[state=open]:border-sky data-[state=open]:shadow-[0_0_0_4px_rgb(2_132_199/0.14)]',
          )}
        >
          {Icon && <Icon aria-hidden="true" className="size-4.5 shrink-0 text-ink-muted" />}
          <span id={`${id}-value`} className={cn('flex-1 truncate', !value && 'text-ink-muted')}>
            {value || placeholder}
          </span>
          <ValidMark show={isValid} />
          <motion.span aria-hidden="true" animate={{ rotate: isOpen ? 180 : 0 }} transition={springs.panel}>
            <ChevronDown className="size-4.5 text-ink-muted" />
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
                  initial={{ opacity: 0, scale: 0.97, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -4, transition: { duration: 0.12 } }}
                  transition={springs.panel}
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
                      className="relative flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 py-2"
                    >
                      {index === activeIndex && (
                        <motion.span
                          layoutId={`${id}-active`}
                          transition={springs.press}
                          className="absolute inset-0 rounded-xl bg-sky/12"
                        />
                      )}
                      <span className={cn('relative', option === value && 'font-semibold')}>{option}</span>
                      {option === value && (
                        <motion.span
                          aria-hidden="true"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={springs.panel}
                          className="relative text-sky-ink"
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
    </div>
  )
}
