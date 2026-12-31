import { useEffect } from 'react'
import { NavLink, useLocation, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { BRAND_NAME, BRAND_SUBTITLE } from '../../constants/brand.js'
import AirFlowEmblem from '../brand/AirFlowEmblem.jsx'
import FlightDeckPanel from '../brand/FlightDeckPanel.jsx'
import RecaptchaNotice from '../RecaptchaNotice.jsx'
import { TRANSITIONS } from '../../motion/tokens.js'
import { FormTransition } from '../ui/MotionPrimitives.jsx'
import { cn } from '../../utils/cn.js'
import { preloadRecaptcha } from '../../utils/recaptcha.js'

const TABS = [
  { path: '/login', label: 'התחברות' },
  { path: '/register', label: 'הרשמה' },
]

/**
 * Stays mounted while switching between login and register; only the form changes.
 * On phones only the form row grows, so the tabs stay in place when a form is shorter than the screen.
 * When the form is taller than the window the page scrolls, and the dark panel stays in place.
 */
export default function AuthLayout() {
  const outlet = useOutlet()
  const { pathname } = useLocation()

  useEffect(preloadRecaptcha, [])

  return (
    <div data-auth-layout className="grid min-h-dvh max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(29rem,5fr)_7fr]">
      <div className="order-2 flex flex-col px-5 py-8 sm:px-10 lg:order-1 lg:px-14 lg:pt-6 lg:pb-3 lg:short:pt-4">
        <div className="mx-auto hidden w-full flex-col items-center justify-center text-center lg:flex">
          <div className="flex items-center justify-center gap-3">
            <AirFlowEmblem className="size-13 short:size-11" />
            <span className="text-2xl font-semibold tracking-tight" dir="ltr">{BRAND_NAME}</span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-ink-muted short:mt-1">{BRAND_SUBTITLE}</p>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col lg:pt-5 lg:short:pt-3">
          <nav aria-label="כניסה למערכת" className="relative mb-6 grid short:mb-4 grid-cols-2 rounded-2xl border border-hairline bg-ink/6 p-1">
            {/* One pill that slides by its own width, with no layout measuring */}
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ x: pathname === '/register' ? '-100%' : '0%' }}
              transition={TRANSITIONS.status}
              className="absolute inset-y-1 start-1 w-[calc(50%-0.25rem)] rounded-xl border border-white bg-white/80 shadow-[0_1px_4px_rgb(9_26_50/0.16)]"
            />
            {TABS.map((tab) => (
              <NavLink
                key={tab.path}
                to={tab.path}
                className={({ isActive }) => cn(
                  'relative grid h-11 place-items-center rounded-xl font-medium transition-colors',
                  isActive ? 'text-ink' : 'text-ink-muted hover:bg-white/60 hover:text-ink',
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
