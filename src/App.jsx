import { useEffect, useLayoutEffect, useRef } from 'react'
import { Provider as TooltipProvider } from '@radix-ui/react-tooltip'
import { MotionConfig, useReducedMotion } from 'framer-motion'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import AppShell from './components/layout/AppShell.jsx'
import AuthLayout from './components/layout/AuthLayout.jsx'
import GuestOnlyRoute from './components/routing/GuestOnlyRoute.jsx'
import ProtectedRoute from './components/routing/ProtectedRoute.jsx'
import LoadingScreen from './components/ui/LoadingScreen.jsx'
import { PageTransition } from './components/ui/MotionPrimitives.jsx'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import DelegationPage from './pages/DelegationPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NewProposalPage from './pages/NewProposalPage.jsx'
import ProposalPage from './pages/ProposalPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'

// The browser would return to the old position after a refresh and on Back. Every page starts at its top.
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'

function AppRoutes() {
  const { user, isInitializing, initError, refreshUser } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const isReady = !isInitializing && !initError
  const hasShownPage = useRef(false)
  const userId = user?.id
  const previousUserId = useRef(undefined)

  useEffect(() => {
    if (isReady) hasShownPage.current = true
  }, [isReady])

  // Login and register share one key: AuthLayout stays mounted and animates only the form.
  // The key follows `user`, so sending a guest from "/" to "/login" is not animated as a page change.
  // The id is part of it, so another user never sees state that a page kept for the previous one.
  const transitionKey = user ? `${user.id}:${location.pathname}` : 'auth'

  // On the first load, on every new page and for a new user. A layout effect runs before the browser draws,
  // so the old position is never seen. Choosing a filter changes only the search part, so it does not scroll.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [location.pathname, userId])

  // Another tab can replace the user without this tab passing through /login. The new user also
  // starts on the clean dashboard, and not on the page of the previous one.
  useEffect(() => {
    if (userId && previousUserId.current && userId !== previousUserId.current) navigate('/', { replace: true })
    previousUserId.current = userId
  }, [userId])

  // Wait for /auth/me before choosing a route, so a refresh never flashes the login page.
  if (!isReady) {
    return <LoadingScreen error={initError} onRetry={refreshUser} />
  }

  return (
    <AppShell>
      {/* No exit animation: the route guards empty the old page as soon as `user` changes, so an exit
          would only show a blank screen. */}
      {/* The first page replaces the loading screen at once: a fade would flash the light background. */}
      <PageTransition key={transitionKey} instant={!hasShownPage.current}>
        <Routes location={location}>
          <Route element={<GuestOnlyRoute />}>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/proposals/new" element={<NewProposalPage />} />
            <Route path="/proposals/:id" element={<ProposalPage />} />
            <Route path="/delegation" element={<DelegationPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </PageTransition>
    </AppShell>
  )
}

/** main.jsx adds BrowserRouter; tests use MemoryRouter instead. */
export default function App() {
  // reducedMotion="user" alone stops only movement. skipAnimations also stops the charts and the counting numbers.
  const prefersReducedMotion = useReducedMotion()
  return (
    <MotionConfig reducedMotion="user" skipAnimations={prefersReducedMotion ?? undefined}>
      <TooltipProvider delayDuration={250}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </TooltipProvider>
      <Toaster
        dir="rtl"
        position="top-center"
        toastOptions={{
          className: 'glass',
          style: { background: 'rgb(255 255 255 / 0.9)', color: 'var(--color-ink)', borderRadius: '16px', fontFamily: 'var(--font-sans)', fontSize: '15px' },
        }}
      />
    </MotionConfig>
  )
}
