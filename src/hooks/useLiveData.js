import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/apiClient.js'
import { ERROR_CODES, getErrorMessage } from '../constants/errorCodes.js'
import { getServerTime } from '../utils/serverClock.js'

const REFRESH_INTERVAL_MS = 60000
const MIN_DELAY_MS = 1000
const NOTHING_LOADED = { load: null, data: null, error: null, loadedAt: 0 }
const takeNext = (current, next) => next

/**
 * Loads data and keeps it fresh: once a minute, and right after `getNextChange(data, now)`, the time
 * when a proposal opens or closes. The page never changes a status by itself; it asks the server.
 * `load` must come from useCallback: a new function (a new filter) loads again.
 * While `isLoading`, `data` is still the previous answer. An `error` beside `data` means the last
 * refresh failed. `merge(current, next)` chooses what to keep when a refresh arrives.
 */
export function useLiveData(load, getNextChange, merge = takeNext) {
  const [result, setResult] = useState(NOTHING_LOADED)
  const lastRequest = useRef(0)
  const running = useRef(null) // The promise of a request that has no answer yet.
  const isLoading = result.load !== load

  const loadNow = useCallback(async () => {
    lastRequest.current += 1
    const number = lastRequest.current
    let data = null
    let error = null
    try {
      data = await load()
    } catch (loadError) {
      // Any other error is a bug with a technical English message, which users must not see.
      error = loadError instanceof ApiError
        ? loadError
        : new ApiError(ERROR_CODES.INTERNAL, getErrorMessage(ERROR_CODES.INTERNAL))
    }
    if (number !== lastRequest.current) return // A newer request will bring the right answer.
    running.current = null
    setResult((current) => {
      // After a failed refresh the old data is still useful, but not when it belongs to another filter.
      const lastData = current.load === load ? current.data : null
      const nextData = lastData && data ? merge(lastData, data) : data
      return { load, data: error ? lastData : nextData, error, loadedAt: Date.now() }
    })
  }, [load, merge])

  /** Always sends a new request, for when an answer that is already on its way may be too old. */
  const reload = useCallback(() => {
    running.current = loadNow()
    return running.current
  }, [loadNow])

  /** Sends a request unless one is already on its way: a tab that returns has two reasons to ask. */
  const refresh = useCallback(() => running.current ?? reload(), [reload])

  /** Changes the loaded data with something newer from the server, such as a live update. */
  const update = useCallback((change) => {
    setResult((current) => (current.data ? { ...current, data: change(current.data), error: null } : current))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  useEffect(() => {
    if (isLoading || !result.data) return undefined
    const now = getServerTime()
    const untilChange = getNextChange(result.data, now) - now
    // Both are counted from the last answer, so frequent live updates do not postpone the refresh forever.
    const sinceAnswer = Date.now() - result.loadedAt
    const delay = Math.max(MIN_DELAY_MS - sinceAnswer, Math.min(REFRESH_INTERVAL_MS - sinceAnswer, untilChange), 0)
    let isWaiting = false // The time came while the tab was hidden.

    function refreshWhenVisible() {
      isWaiting = document.visibilityState !== 'visible'
      if (!isWaiting) refresh()
    }
    function handleVisibilityChange() {
      if (isWaiting) refreshWhenVisible()
    }
    const timer = setTimeout(refreshWhenVisible, delay)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isLoading, result, getNextChange, refresh])

  /** For a "try again" button: shows the loading state, unlike the quiet refreshes. */
  function retry() {
    setResult((current) => ({ ...current, load: null }))
    reload()
  }

  return { data: result.data, error: isLoading ? null : result.error, isLoading, retry, refresh, reload, update }
}

/** The next time one of the proposals opens or closes, or Infinity. */
export function getNextProposalChange(proposals, now) {
  const times = proposals.flatMap(({ opensAt, closesAt }) => [Date.parse(opensAt), Date.parse(closesAt)])
  return Math.min(...times.filter((time) => time > now))
}
