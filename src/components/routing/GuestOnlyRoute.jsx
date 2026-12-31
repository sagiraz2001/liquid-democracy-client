import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

/**
 * Also performs the redirect after login: once `user` is set, the guest pages are left.
 * Always to the clean dashboard. Nothing in the address can choose another target.
 */
export default function GuestOnlyRoute() {
  const { user } = useAuth()
  return user ? <Navigate to="/" replace /> : <Outlet />
}
