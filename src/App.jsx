import { useEffect, useRef } from 'react'
import { Provider as TooltipProvider } from '@radix-ui/react-tooltip'
import { MotionConfig } from 'framer-motion'
import { Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { Toaster } from 'sonner'
import AppShell from './components/layout/AppShell.jsx'
import AuthLayout from './components/layout/AuthLayout.jsx'
import GuestOnlyRoute from './components/routing/GuestOnlyRoute.jsx'
import ProtectedRoute from './components/routing/ProtectedRoute.jsx'
import LoadingScreen from './components/ui/LoadingScreen.jsx'
import { PageTransition } from './components/ui/MotionPrimitives.jsx'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NewProposalPage from './pages/NewProposalPage.jsx'
import ProposalPage from './pages/ProposalPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'

function AppRoutes() {
  const { user, isInitializing, initError, refreshUser } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const navigationType = useNavigationType()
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

  // A new page starts at its top. Back and Forward ("POP") are left to the browser.
  // Only the key matters here: choosing a filter also navigates, but must not scroll.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [transitionKey])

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
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </PageTransition>
    </AppShell>
  )
}

/** main.jsx adds BrowserRouter; tests use MemoryRouter instead. */
export default function App() {
  return (
    <MotionConfig reducedMotion="user">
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
