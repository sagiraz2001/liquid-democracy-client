import { motion } from 'framer-motion'
import { LoaderCircle } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import { CONTROL_CLASS, IDLE_CLASS, MUTED_CLASS, SOLID_CLASS } from './controlStyles.js'
import { PRESSED, TRANSITIONS } from '../../motion/tokens.js'

const VARIANTS = {
  primary: cn(CONTROL_CLASS, SOLID_CLASS),
  glass: 'glass text-ink hover:bg-white/90',
  secondary: cn(CONTROL_CLASS, IDLE_CLASS),
  muted: MUTED_CLASS,
  ghost: 'text-ink-muted hover:bg-ink/7 hover:text-ink',
  ghostRose: 'text-ink-muted hover:bg-rose/8 hover:text-rose', // Leaving, or cancelling something of the member's own.
  danger: cn(CONTROL_CLASS, 'border-crimson-ink bg-crimson-ink text-white not-disabled:hover:bg-crimson'),
}

const BASE_CLASS = 'inline-flex h-12 items-center justify-center gap-2 rounded-xl px-5 font-semibold transition-colors duration-160'

/** For a <Link> that looks like a button. */
export function getButtonClass(variant = 'primary', className) {
  return cn(BASE_CLASS, 'transition-[color,background-color,border-color,scale] active:scale-98 motion-reduce:active:scale-100', VARIANTS[variant], className)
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
      whileTap={isDisabled ? undefined : PRESSED}
      transition={TRANSITIONS.tap}
      className={cn(
        BASE_CLASS,
        'disabled:cursor-not-allowed',
        disabled && !loading && 'opacity-50',
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {loading && (
        <motion.span aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={TRANSITIONS.readout}>
          <LoaderCircle className="size-4.5 animate-spin motion-reduce:animate-none" />
        </motion.span>
      )}
      {children}
    </motion.button>
  )
}
