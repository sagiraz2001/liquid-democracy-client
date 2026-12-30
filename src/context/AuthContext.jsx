import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { authApi, setSessionExpiredHandler } from '../api/apiClient.js'
import { ERROR_CODES } from '../constants/errorCodes.js'

const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

/** The only owner of the logged-in user. The session itself lives in the HttpOnly cookie. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isInitializing, setIsInitializing] = useState(true)
  const [initError, setInitError] = useState('')

  const refreshUser = useCallback(async () => {
    setIsInitializing(true)
    setInitError('')
    try {
      const data = await authApi.me()
      setUser(data.user)
    } catch (error) {
      if (error.code === ERROR_CODES.INVALID_TOKEN) {
        setUser(null)
      } else {
        // An unreachable server does not mean "logged out", so offer a retry instead of /login.
        setInitError(error.message)
      }
    } finally {
      setIsInitializing(false)
    }
  }, [])

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null))
    refreshUser()
    return () => setSessionExpiredHandler(null)
  }, [refreshUser])

  async function login(credentials) {
    const data = await authApi.login(credentials)
    setUser(data.user)
  }

  async function register(details) {
    const data = await authApi.register(details)
    setUser(data.user)
    toast.success('החשבון נוצר ואתם מחוברים.')
  }

  async function logout() {
    try {
      await authApi.logout()
    } catch (error) {
      if (error.code !== ERROR_CODES.INVALID_TOKEN) {
        // The cookie is still valid, so showing "logged out" here would be false.
        toast.error('ההתנתקות נכשלה ואתם עדיין מחוברים. נא לנסות שוב.')
        return
      }
    }
    setUser(null)
    toast.success('התנתקתם מהמערכת.')
  }

  const value = { user, isInitializing, initError, login, register, logout, refreshUser }
  return <AuthContext value={value}>{children}</AuthContext>
}
