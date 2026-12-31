import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { authApi, setSessionExpiredHandler } from '../api/apiClient.js'
import { ERROR_CODES } from '../constants/errorCodes.js'

const AuthContext = createContext(null)

// Tells the other tabs of this browser that the session changed. The message carries no user data.
const CHANNEL_NAME = 'airflow-auth'
const SESSION_CHANGED = 'session-changed'
const MIN_CHECK_INTERVAL_MS = 30000

export function useAuth() {
  return useContext(AuthContext)
}

/** The only owner of the logged-in user. The session itself lives in the HttpOnly cookie. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isInitializing, setIsInitializing] = useState(true)
  const [initError, setInitError] = useState('')
  // Every check, login and logout gets the next number. An answer older than the last one applied is
  // ignored, so a slow /auth/me can never undo a newer login, logout or check.
  const lastNumber = useRef(0)
  const lastApplied = useRef(0)
  const channel = useRef(null)
  const lastVisibleCheck = useRef(0)
  const isLoggedIn = Boolean(user)

  const takeNumber = useCallback(() => {
    lastNumber.current += 1
    return lastNumber.current
  }, [])

  const changeUser = useCallback((nextUser, number = takeNumber()) => {
    if (number < lastApplied.current) return
    lastApplied.current = number
    setUser(nextUser)
  }, [takeNumber])

  const refreshUser = useCallback(async () => {
    const number = takeNumber()
    setIsInitializing(true)
    setInitError('')
    try {
      changeUser(await authApi.me(), number)
    } catch (error) {
      if (error.code === ERROR_CODES.INVALID_TOKEN) {
        changeUser(null, number)
      } else if (number > lastApplied.current) {
        // An unreachable server does not mean "logged out", so offer a retry instead of /login.
        setInitError(error.message)
      }
    } finally {
      setIsInitializing(false)
    }
  }, [changeUser, takeNumber])

  /** Quiet check without the loading screen. Never call it from an effect that depends on `user`. */
  const checkSession = useCallback(async () => {
    const number = takeNumber()
    let currentUser = null
    try {
      currentUser = await authApi.me()
    } catch (error) {
      if (error.code !== ERROR_CODES.INVALID_TOKEN) return // Unreachable server: nothing is known.
    }
    changeUser(currentUser, number)
  }, [changeUser, takeNumber])

  useEffect(() => {
    setSessionExpiredHandler(() => changeUser(null))
    refreshUser()
    return () => setSessionExpiredHandler(null)
  }, [refreshUser, changeUser])

  // Another tab logged in or out. Receiving never sends, so tabs cannot answer each other in a loop.
  useEffect(() => {
    channel.current = new BroadcastChannel(CHANNEL_NAME)
    channel.current.onmessage = checkSession
    return () => channel.current.close()
  }, [checkSession])

  // The session may have expired while the user was in another tab. A guest has nothing to expire,
  // and the interval keeps a browser that switches often from flooding the server.
  useEffect(() => {
    if (!isLoggedIn) return undefined
    function handleVisibilityChange() {
      const isDue = Date.now() - lastVisibleCheck.current >= MIN_CHECK_INTERVAL_MS
      if (document.visibilityState !== 'visible' || !isDue) return
      lastVisibleCheck.current = Date.now()
      checkSession()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [isLoggedIn, checkSession])

  useEffect(() => {
    // Browser Back from another site can restore this page from memory, with the old user on it.
    function handlePageShow(event) {
      if (event.persisted) refreshUser()
    }
    window.addEventListener('pageshow', handlePageShow)
    return () => window.removeEventListener('pageshow', handlePageShow)
  }, [refreshUser])

  /** After login, register and logout: updates this tab and tells the others. */
  function announceUser(nextUser) {
    changeUser(nextUser)
    channel.current.postMessage(SESSION_CHANGED)
  }

  async function login(credentials) {
    announceUser(await authApi.login(credentials))
  }

  async function register(details) {
    announceUser(await authApi.register(details))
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
    announceUser(null)
    toast.success('התנתקתם מהמערכת.')
  }

  const value = { user, isInitializing, initError, login, register, logout, refreshUser }
  return <AuthContext value={value}>{children}</AuthContext>
}
