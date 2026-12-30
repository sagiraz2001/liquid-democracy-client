import { Check } from 'lucide-react'
import { motion } from 'framer-motion'
import { springs } from './ui/MotionPrimitives.jsx'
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
              'flex items-center gap-1.5 rounded-full border py-1 ps-1.5 pe-2.5 text-xs font-medium transition-colors duration-200',
              isDone ? 'border-emerald/35 bg-emerald/8 text-emerald-ink' : 'border-hairline bg-porcelain text-ink-muted',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'grid size-3.5 place-items-center rounded-full border transition-colors duration-200',
                isDone ? 'border-emerald-ink bg-emerald-ink text-white' : 'border-field',
              )}
            >
              <motion.span initial={false} animate={{ scale: isDone ? 1 : 0 }} transition={springs.press}>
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
