import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

/** UX only: the server checks the session on every protected request. */
export default function ProtectedRoute() {
  const { user } = useAuth()
  const { pathname, search } = useLocation()

  if (!user) {
    const requested = pathname + search
    const query = requested === '/' ? '' : `?returnTo=${encodeURIComponent(requested)}`
    return <Navigate to={`/login${query}`} replace />
  }
  return <Outlet />
}
