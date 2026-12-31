import { useState } from 'react'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import { AnimatePresence, motion } from 'framer-motion'
import { TRANSITIONS } from '../../motion/tokens.js'

/**
 * Wraps one focusable element. Needs the TooltipProvider that App renders.
 * `showOnTap` is for a button whose only job is the tooltip: a touch screen has no hover.
 */
export default function Tooltip({ content, showOnTap = false, children }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <RadixTooltip.Root open={isOpen} onOpenChange={setIsOpen}>
      <RadixTooltip.Trigger
        asChild
        // Only keyboard focus opens it, not the focus a closing modal gives back after a click.
        onFocus={(event) => {
          if (!event.target.matches(':focus-visible')) event.preventDefault()
        }}
        // Radix closes the tooltip on a press; preventDefault keeps it open.
        onPointerDown={showOnTap ? (event) => event.preventDefault() : undefined}
        onClick={showOnTap ? (event) => { event.preventDefault(); setIsOpen(true) } : undefined}
      >
        {children}
      </RadixTooltip.Trigger>
      <AnimatePresence>
        {isOpen && (
          <RadixTooltip.Portal forceMount>
            <RadixTooltip.Content asChild forceMount sideOffset={10} collisionPadding={12}>
              <motion.div
                className="glass-dark z-50 max-w-72 rounded-lg px-3 py-1.5 text-sm text-white"
                initial={{ opacity: 0, y: -4, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={TRANSITIONS.popover}
              >
                {content}
              </motion.div>
            </RadixTooltip.Content>
          </RadixTooltip.Portal>
        )}
      </AnimatePresence>
    </RadixTooltip.Root>
  )
}
