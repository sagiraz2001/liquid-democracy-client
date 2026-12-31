import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { motion } from 'framer-motion'
import { useAuth } from '../../context/AuthContext.jsx'
import { BRAND_NAME } from '../../constants/brand.js'
import AirFlowEmblem from '../brand/AirFlowEmblem.jsx'
import CrewPassModal from '../CrewPassModal.jsx'
import Badge from '../ui/Badge.jsx'
import Button from '../ui/Button.jsx'
import Tooltip from '../ui/Tooltip.jsx'
import { springs } from '../ui/MotionPrimitives.jsx'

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
      transition={springs.glide}
      className="sticky top-3 z-40 mx-auto w-[calc(100%-1.5rem)] max-w-6xl"
    >
      <div className="glass flex h-16 items-center justify-between gap-3 rounded-2xl ps-4 pe-2.5">
        <Link to="/" aria-label={`${BRAND_NAME}, לדף הראשי`} className="flex items-center gap-3 rounded-lg">
          <AirFlowEmblem />
          <span dir="ltr" className="hidden text-lg font-semibold sm:inline">{BRAND_NAME}</span>
        </Link>

        <div className="flex min-w-0 items-center gap-1.5">
          <Tooltip content="הצגת כרטיס איש הצוות">
            <Button
              variant="ghost"
              aria-haspopup="dialog"
              onClick={() => setIsPassOpen(true)}
              className="h-11 min-w-0 px-3 text-ink"
            >
              <bdi className="truncate">{user.fullName}</bdi>
              {user.department && (
                <Badge className="hidden max-w-60 md:inline-flex"><bdi className="truncate">{user.department}</bdi></Badge>
              )}
            </Button>
          </Tooltip>
          <Tooltip content="התנתקות מהמערכת">
            <Button variant="ghost" loading={isLoggingOut} onClick={handleLogout} aria-label="התנתקות" className="h-11 shrink-0 px-3">
              {!isLoggingOut && <LogOut aria-hidden="true" className="size-4.5 -scale-x-100" />}
              <span className="hidden sm:inline">התנתקות</span>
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
