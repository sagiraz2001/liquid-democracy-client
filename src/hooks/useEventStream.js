import { useEffect, useState } from 'react'
import { syncServerClock } from '../utils/serverClock.js'

const FALLBACK_INTERVAL_MS = 10000

function isPageVisible() {
  return document.visibilityState === 'visible'
}

/**
 * One live connection to the server, only while `isEnabled` and while the tab is visible. Without a
 * connection, `refresh` asks the server every 10 seconds until the connection returns.
 * `onEvent(data)` receives every event, and returns true after the last one.
 * `onEvent` and `refresh` must come from useCallback: a new function would connect again.
 * Returns true when live, false when not, and null before the first answer.
 */
export function useEventStream({ url, eventName, isEnabled, onEvent, refresh }) {
  const [isVisible, setIsVisible] = useState(isPageVisible)
  const [isLive, setIsLive] = useState(null)

  useEffect(() => {
    if (!isEnabled) return undefined
    let isActive = true
    setIsVisible(isPageVisible())

    async function handleVisibilityChange() {
      if (!isPageVisible()) {
        setIsVisible(false)
        return
      }
      // Things may have changed in the meantime, so ask first and connect only after the answer.
      await refresh()
      if (isActive) setIsVisible(isPageVisible())
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      isActive = false
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isEnabled, refresh])

  useEffect(() => {
    if (!isEnabled || !isVisible) return undefined
    let source = null
    let fallbackTimer = null

    function stopFallback() {
      clearInterval(fallbackTimer)
      fallbackTimer = null
    }

    function connect() {
      source = new EventSource(url, { withCredentials: true })
      source.onopen = () => {
        stopFallback()
        setIsLive(true)
      }
      source.addEventListener(eventName, (event) => {
        const data = JSON.parse(event.data)
        syncServerClock(data.serverTime)
        // After the last event the server ends the stream. Without close() the browser would reconnect forever.
        if (onEvent(data)) source.close()
      })
      source.onerror = () => {
        setIsLive(false)
        if (fallbackTimer) return
        fallbackTimer = setInterval(checkAgain, FALLBACK_INTERVAL_MS)
        // The browser gave up, and cannot say why. An ordinary request tells (for example, no session).
        if (source.readyState === EventSource.CLOSED) refresh()
      }
    }

    function checkAgain() {
      refresh()
      // After a lost connection the browser tries again by itself, but not after an error answer.
      if (source.readyState === EventSource.CLOSED) connect()
    }

    connect()
    return () => {
      source.close()
      stopFallback()
    }
  }, [url, eventName, isEnabled, isVisible, onEvent, refresh])

  return isLive
}
