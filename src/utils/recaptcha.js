import { ApiError } from '../api/apiClient.js'
import { ERROR_CODES, getErrorMessage } from '../constants/errorCodes.js'

const LOAD_TIMEOUT_MS = 10000
let scriptPromise = null

function getSiteKey() {
  return (import.meta.env.VITE_RECAPTCHA_SITE_KEY ?? '').trim()
}

export function isRecaptchaEnabled() {
  return getSiteKey() !== ''
}

/** Adds Google's script once. A failed load can be retried on the next submit. */
function loadScript(siteKey) {
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      const fail = () => {
        script.remove()
        scriptPromise = null
        reject(new Error('reCAPTCHA failed to load'))
      }
      const timer = setTimeout(fail, LOAD_TIMEOUT_MS)
      script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`
      script.async = true
      script.onerror = () => {
        clearTimeout(timer)
        fail()
      }
      script.onload = () => {
        window.grecaptcha.ready(() => {
          clearTimeout(timer)
          resolve()
        })
      }
      document.head.appendChild(script)
    })
  }
  return scriptPromise
}

/**
 * Returns a new one-time token for 'login' or 'register'.
 * Without a site key it returns '' and the server's RECAPTCHA_MODE=auto fallback applies.
 */
export async function getCaptchaToken(action) {
  const siteKey = getSiteKey()
  if (!siteKey) {
    return ''
  }
  try {
    await loadScript(siteKey)
    return await window.grecaptcha.execute(siteKey, { action })
  } catch {
    throw new ApiError(ERROR_CODES.CAPTCHA_FAILED, getErrorMessage(ERROR_CODES.CAPTCHA_FAILED))
  }
}

/** Starts loading early so the first submit is fast. Errors are reported on submit instead. */
export function preloadRecaptcha() {
  const siteKey = getSiteKey()
  if (siteKey) {
    loadScript(siteKey).catch(() => {})
  }
}
