import { useRef } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import { springs } from './MotionPrimitives.jsx'

/**
 * Radix handles the focus trap, Escape, outside clicks and returning focus.
 * `title` and `description` are always announced; hideHeader hides them visually when
 * the content has its own heading. `closeClassName` recolours the X for dark headers.
 */
export default function Modal({
  open, onOpenChange, title, description, hideHeader = false, className, closeClassName, children,
}) {
  // Radix can only return focus to its own Trigger, so remember what opened the modal.
  const openerRef = useRef(null)

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-cockpit/30 backdrop-blur-md"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              />
            </Dialog.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center p-4">
              <Dialog.Content
                asChild
                forceMount
                onOpenAutoFocus={() => { openerRef.current = document.activeElement }}
                onCloseAutoFocus={(event) => {
                  event.preventDefault()
                  openerRef.current?.focus()
                }}
              >
                <motion.div
                  className={cn(
                    'glass bg-white/85 pointer-events-auto relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl p-6 outline-none',
                    className,
                  )}
                  initial={{ opacity: 0, scale: 0.94, y: 18 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.14 } }}
                  transition={springs.glide}
                >
                  <div className={hideHeader ? 'sr-only' : 'mb-5 pe-10'}>
                    <Dialog.Title className="text-xl font-semibold">{title}</Dialog.Title>
                    <Dialog.Description className="mt-1 text-ink-muted">{description}</Dialog.Description>
                  </div>
                  {children}
                  <Dialog.Close asChild>
                    <motion.button
                      type="button"
                      aria-label="סגירה"
                      whileHover={{ rotate: 90 }}
                      whileTap={{ scale: 0.9 }}
                      transition={springs.panel}
                      className={cn(
                        'absolute end-4 top-4 z-10 grid size-10 place-items-center rounded-full bg-ink/6 text-ink hover:bg-ink/12',
                        closeClassName,
                      )}
                    >
                      <X aria-hidden="true" className="size-4.5" />
                    </motion.button>
                  </Dialog.Close>
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
