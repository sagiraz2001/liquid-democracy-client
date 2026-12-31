import { Check } from 'lucide-react'
import { motion } from 'framer-motion'
import { TRANSITIONS } from '../motion/tokens.js'
import { cn } from '../utils/cn.js'
import { PASSWORD_REQUIREMENTS } from '../utils/authValidation.js'

/** Live checklist for a new password. `id` connects it to the input with aria-describedby. */
export default function PasswordRequirements({ id, password, className }) {
  return (
    <ul id={id} aria-label="דרישות הסיסמה" className={cn('flex flex-wrap gap-1.5', className)}>
      {PASSWORD_REQUIREMENTS.map(({ name, prefix, label, isMet }) => {
        const isDone = isMet(password)
        return (
          <li
            key={name}
            className={cn(
              'flex items-center cursor-default gap-1.5 rounded-full py-1.25 ps-1.5 pe-2.5 text-xs font-medium transition-colors duration-200',
              isDone ? 'bg-emerald/7 text-emerald-ink' : 'bg-ink/6 text-ink-muted',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'grid size-3.5 place-items-center rounded-full border transition-colors duration-200',
                isDone ? 'border-emerald-ink bg-emerald-ink text-white' : 'border-field',
              )}
            >
              <motion.span initial={false} animate={{ scale: isDone ? 1 : 0 }} transition={TRANSITIONS.press}>
                <Check className="size-2.5" strokeWidth={3.5} />
              </motion.span>
            </span>
            <span>
              {prefix && <bdi dir="ltr">{prefix}</bdi>} {label}
              <span className="sr-only">{isDone ? ' (הושלם)' : ' (חסר)'}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
