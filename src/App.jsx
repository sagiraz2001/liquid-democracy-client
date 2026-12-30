import { Provider as TooltipProvider } from '@radix-ui/react-tooltip'
import { AnimatePresence, MotionConfig } from 'framer-motion'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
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
import RegisterPage from './pages/RegisterPage.jsx'

const AUTH_PATHS = ['/login', '/register']

function AppRoutes() {
  const { isInitializing, initError, refreshUser } = useAuth()
  const location = useLocation()

  // Wait for /auth/me before choosing a route, so a refresh never flashes the login page.
  if (isInitializing || initError) {
    return <LoadingScreen error={initError} onRetry={refreshUser} />
  }

  // Login and register share one key: AuthLayout stays mounted and animates only the form.
  const transitionKey = AUTH_PATHS.includes(location.pathname) ? 'auth' : location.pathname
  return (
    <AppShell>
      <AnimatePresence mode="wait">
        <PageTransition key={transitionKey}>
          <Routes location={location}>
            <Route element={<GuestOnlyRoute />}>
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
              </Route>
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<DashboardPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </PageTransition>
      </AnimatePresence>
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
