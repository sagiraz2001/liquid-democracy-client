import { useEffect } from 'react'
import { NavLink, useLocation, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { BRAND_NAME } from '../../constants/brand.js'
import AirFlowEmblem from '../brand/AirFlowEmblem.jsx'
import FlightDeckPanel from '../brand/FlightDeckPanel.jsx'
import RecaptchaNotice from '../RecaptchaNotice.jsx'
import { FormTransition, springs } from '../ui/MotionPrimitives.jsx'
import { cn } from '../../utils/cn.js'
import { preloadRecaptcha } from '../../utils/recaptcha.js'

const TABS = [
  { path: '/login', label: 'התחברות' },
  { path: '/register', label: 'הרשמה' },
]

/**
 * Stays mounted while switching between login and register; only the form changes.
 * On desktop the form column scrolls by itself: a taller form never adds a page scrollbar,
 * which would shift both columns.
 */
export default function AuthLayout() {
  const outlet = useOutlet()
  const { pathname, search } = useLocation()

  useEffect(preloadRecaptcha, [])

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(29rem,5fr)_7fr]">
      <div className="order-2 flex flex-col px-5 py-8 [scrollbar-gutter:stable_both-edges] [scrollbar-width:thin] sm:px-10 lg:order-1 lg:h-dvh lg:min-h-160 lg:overflow-y-auto lg:px-14 lg:py-7">
        <div className="mx-auto hidden w-full flex-col items-center justify-center text-center lg:flex">
          <div className="flex items-center justify-center gap-3">
            <AirFlowEmblem className="size-13" />
            <span className="text-2xl font-semibold tracking-tight" dir="ltr">{BRAND_NAME}</span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-ink-muted">הצבעות קהילה · <bdi>AirFlow</bdi></p>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col lg:pt-6">
          <nav aria-label="כניסה למערכת" className="relative mb-7 grid grid-cols-2 rounded-2xl border border-hairline bg-ink/6 p-1">
            {/* One pill that slides by its own width, with no layout measuring */}
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ x: pathname === '/register' ? '-100%' : '0%' }}
              transition={springs.glide}
              className="glass absolute inset-y-1 start-1 w-[calc(50%-0.25rem)] rounded-xl shadow-[inset_0_1px_0_#fff,0_1px_4px_rgb(9_26_50/0.16)]"
            />
            {TABS.map((tab) => (
              <NavLink
                key={tab.path}
                to={tab.path + search}
                className={({ isActive }) => cn(
                  'relative grid h-11 place-items-center rounded-xl font-medium transition-colors',
                  isActive ? 'text-ink' : 'text-ink-muted hover:text-ink',
                )}
              >
                {tab.label}
              </NavLink>
            ))}
          </nav>

          <AnimatePresence mode="wait" initial={false}>
            <FormTransition key={pathname}>
              {outlet}
              <RecaptchaNotice />
            </FormTransition>
          </AnimatePresence>
        </div>
      </div>

      <FlightDeckPanel />
    </div>
  )
}
