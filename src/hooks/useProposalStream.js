import { useEffect, useState } from 'react'
import { proposalsApi } from '../api/apiClient.js'
import { syncServerClock } from '../utils/serverClock.js'

const FALLBACK_INTERVAL_MS = 10000

function isPageVisible() {
  return document.visibilityState === 'visible'
}

/**
 * Live results of one open proposal. There is a connection only while the proposal is open and the tab
 * is visible. Without one, the page asks the server every 10 seconds until the connection returns.
 * `onResult` and `refresh` must come from useCallback: a new function would connect again.
 * Returns true when live, false when not, and null before the first answer.
 */
export function useProposalStream({ proposalId, isOpen, onResult, refresh }) {
  const [isVisible, setIsVisible] = useState(isPageVisible)
  const [isLive, setIsLive] = useState(null)

  useEffect(() => {
    if (!isOpen) return undefined
    let isActive = true
    setIsVisible(isPageVisible())

    async function handleVisibilityChange() {
      if (!isPageVisible()) {
        setIsVisible(false)
        return
      }
      // The proposal may have closed in the meantime, so ask first and connect only after the answer.
      await refresh()
      if (isActive) setIsVisible(isPageVisible())
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      isActive = false
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isOpen, refresh])

  useEffect(() => {
    if (!isOpen || !isVisible) return undefined
    let source = null
    let fallbackTimer = null

    function stopFallback() {
      clearInterval(fallbackTimer)
      fallbackTimer = null
    }

    function connect() {
      source = new EventSource(proposalsApi.streamUrl(proposalId), { withCredentials: true })
      source.onopen = () => {
        stopFallback()
        setIsLive(true)
      }
      source.addEventListener('tally', (event) => {
        const result = JSON.parse(event.data)
        // After the final result the server ends the stream. Without close() the browser would reconnect forever.
        if (result.status === 'CLOSED' || result.tally.isFinal) source.close()
        syncServerClock(result.serverTime)
        onResult(result)
      })
      source.onerror = () => {
        setIsLive(false)
        if (fallbackTimer) return
        fallbackTimer = setInterval(checkAgain, FALLBACK_INTERVAL_MS)
        // The browser gave up, and cannot say why. The proposal's own answer tells (for example, no session).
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
  }, [proposalId, isOpen, isVisible, onResult, refresh])

  return isLive
}
