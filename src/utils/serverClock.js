import { useEffect, useState } from 'react'

// The server decides whether a proposal is open, so countdowns must not trust the device's clock.
let offset = 0

/** apiClient calls this for every response that carries `serverTime`. */
export function syncServerClock(serverTime) {
  offset = Date.parse(serverTime) - Date.now()
}

/** The server's current time in milliseconds, as far as this device can tell. */
export function getServerTime() {
  return Date.now() + offset
}

/** Whether one `serverTime` is before another. An older answer never replaces a newer one. */
export function isOlder(time, otherTime) {
  return Date.parse(time) < Date.parse(otherTime)
}

// One shared timer for all the countdowns on the page.
const listeners = new Set()
let timer = null

function subscribe(listener) {
  listeners.add(listener)
  timer ??= setInterval(() => listeners.forEach((notify) => notify()), 1000)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      timer = null
    }
  }
}

/** Whole seconds, so all the countdowns change together. */
function getCurrentSecond() {
  return Math.floor(getServerTime() / 1000) * 1000
}

/** The server's time, updated every second. */
export function useServerNow() {
  const [now, setNow] = useState(getCurrentSecond)
  useEffect(() => subscribe(() => setNow(getCurrentSecond())), [])
  return now
}
