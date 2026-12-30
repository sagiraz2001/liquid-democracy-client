import { AnimatePresence, motion } from 'framer-motion'
import { LoaderCircle } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import { springs } from './MotionPrimitives.jsx'

const VARIANTS = {
  primary: 'bg-ink text-white hover:bg-cockpit-soft shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_10px_22px_-12px_rgb(9_26_50/0.7)]',
  glass: 'glass text-ink hover:bg-white/90',
  secondary: 'border border-hairline bg-porcelain text-ink hover:border-ink/35',
  ghost: 'text-ink-muted hover:bg-ink/6 hover:text-ink',
  danger: 'bg-crimson-ink text-white hover:bg-crimson',
}

/** Extra props (such as aria-label, or those Radix adds) go to the <button>. */
export default function Button({
  variant = 'primary', loading = false, disabled = false, type = 'button', className, children, ...props
}) {
  const isDisabled = disabled || loading
  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      whileHover={isDisabled ? undefined : { y: -1 }}
      whileTap={isDisabled ? undefined : { scale: 0.975 }}
      transition={springs.press}
      className={cn(
        'inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 font-semibold',
        'transition-colors duration-150 disabled:cursor-not-allowed',
        disabled && !loading && 'opacity-50',
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      <AnimatePresence initial={false}>
        {loading && (
          <motion.span
            aria-hidden="true"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 'auto', opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={springs.panel}
            className="overflow-hidden"
          >
            <LoaderCircle className="size-4.5 animate-spin" />
          </motion.span>
        )}
      </AnimatePresence>
      {children}
    </motion.button>
  )
}
