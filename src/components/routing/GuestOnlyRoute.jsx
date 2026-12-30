import { Navigate, Outlet, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { getSafeRedirect } from '../../utils/safeRedirect.js'

/** Also performs the redirect after login: once `user` is set, the guest pages are left. */
export default function GuestOnlyRoute() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()

  if (user) {
    return <Navigate to={getSafeRedirect(searchParams.get('returnTo'))} replace />
  }
  return <Outlet />
}
