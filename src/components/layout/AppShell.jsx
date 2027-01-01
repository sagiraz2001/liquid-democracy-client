import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { motion } from 'framer-motion'
import { useAuth } from '../../context/AuthContext.jsx'
import { BRAND_NAME } from '../../constants/brand.js'
import AirFlowEmblem from '../brand/AirFlowEmblem.jsx'
import CrewPassModal from '../CrewPassModal.jsx'
import Badge from '../ui/Badge.jsx'
import Button from '../ui/Button.jsx'
import Tooltip from '../ui/Tooltip.jsx'
import { TRANSITIONS } from '../../motion/tokens.js'
import { cn } from '../../utils/cn.js'

/** The two areas of the app. A proposal belongs to the first one, so everything else counts as it. */
function MainNav({ className }) {
  const { pathname } = useLocation()
  const isDelegation = pathname === '/delegation'
  const tabs = [
    { to: '/', label: 'הצעות', isActive: !isDelegation },
    { to: '/delegation', label: 'האצלת קול', isActive: isDelegation },
  ]
  return (
    <nav aria-label="ניווט ראשי" className={cn('flex gap-1', className)}>
      {tabs.map(({ to, label, isActive }) => (
        <Link
          key={to}
          to={to}
          // "true" on a proposal page: the area is active, but the link still leads elsewhere.
          aria-current={pathname === to ? 'page' : isActive || undefined}
          className={cn(
            'relative flex h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-4 whitespace-nowrap transition-colors duration-160 hover:bg-ink/7 hover:text-ink',
            isActive ? 'font-semibold text-ink' : 'font-medium text-ink-muted',
          )}
        >
          {label}
          <span
            aria-hidden="true"
            className={cn('absolute inset-x-4 bottom-1 h-0.5 rounded-full bg-sky transition-transform duration-200', !isActive && 'scale-x-0')}
          />
        </Link>
      ))}
    </nav>
  )
}

function TopBar({ user, onLogout }) {
  const [isPassOpen, setIsPassOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  async function handleLogout() {
    setIsLoggingOut(true)
    await onLogout()
    setIsLoggingOut(false)
  }

  return (
    <motion.header
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={TRANSITIONS.status}
      className="sticky top-3 z-40 mx-auto w-[calc(100%-1.5rem)] max-w-6xl"
    >
      {/* On a phone the navigation is a second row, so the name and the targets keep their size. */}
      <div className="glass grid grid-cols-[auto_1fr] items-center gap-x-3 rounded-2xl ps-4 pe-1.5 sm:h-14 sm:grid-cols-[1fr_auto_1fr]">
        <Link
          to="/"
          aria-label={`${BRAND_NAME}, לדף הראשי`}
          className="my-1.5 flex h-11 shrink-0 items-center gap-3 justify-self-start rounded-lg transition-opacity duration-150 hover:opacity-80"
        >
          <AirFlowEmblem />
          <span dir="ltr" className="hidden text-lg font-semibold sm:inline">{BRAND_NAME}</span>
        </Link>

        <MainNav className="order-last col-span-2 -ms-2.5 mb-1.5 sm:order-none sm:col-span-1 sm:m-0" />

        <div className="flex min-w-0 items-center gap-1.5 justify-self-end">
          <Tooltip content="הצגת כרטיס איש הצוות">
            <Button
              variant="ghost"
              aria-haspopup="dialog"
              onClick={() => setIsPassOpen(true)}
              className="h-11 min-w-0 gap-2.5 rounded-lg px-2.5 text-ink"
            >
              <bdi className="truncate">{user.fullName}</bdi>{' '}
              {/* The only badge inside a button: it is a part of the profile that the button opens. */}
              {user.department && (
                <Badge className="hidden max-w-44 min-w-0 cursor-pointer lg:inline-flex xl:max-w-60"><bdi className="truncate">{user.department}</bdi></Badge>
              )}
            </Button>
          </Tooltip>
          <span aria-hidden="true" data-divider className="h-5 w-px shrink-0 bg-hairline" />
          <Tooltip content="התנתקות מהמערכת">
            <Button variant="ghostRose" loading={isLoggingOut} onClick={handleLogout} aria-label="התנתקות" className="h-11 shrink-0 rounded-lg px-3.5">
              {!isLoggingOut && <LogOut aria-hidden="true" className="size-4.5 -scale-x-100" />}
              <span className="hidden md:inline">התנתקות</span>
            </Button>
          </Tooltip>
        </div>
      </div>
      <CrewPassModal user={user} open={isPassOpen} onOpenChange={setIsPassOpen} />
    </motion.header>
  )
}

/** Mounted once, outside <Routes>. The bar appears only for a logged-in user. */
export default function AppShell({ children }) {
  const { user, logout } = useAuth()
  return (
    <>
      {user && <TopBar key={user.id} user={user} onLogout={logout} />}
      <main>{children}</main>
    </>
  )
}
