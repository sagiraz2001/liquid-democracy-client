import { useRef, useState } from 'react'
import { ApiError, delegationsApi } from '../api/apiClient.js'
import { ERROR_CODES, getErrorMessage } from '../constants/errorCodes.js'

/**
 * Chooses and cancels my delegate, one request at a time. `pending` is the id of the chosen colleague,
 * 'CANCEL' or null. `error` is an ApiError with `candidate`, the colleague who was refused, or null.
 * `onAnswer` receives the new state, and `reload` loads the page's data again.
 * `choose` and `cancel` return true when the change was saved.
 */
export function useDelegate(onAnswer, reload) {
  const [pending, setPending] = useState(null)
  const [error, setError] = useState(null)
  // State changes only on the next render, so a second fast click needs a lock that changes at once.
  const isBusy = useRef(false)

  async function send(action, request, candidate = null) {
    if (isBusy.current) return false
    isBusy.current = true
    setPending(action)
    // An earlier message stays until there is an answer, so that two refusals in a row do not close and open it.
    try {
      onAnswer(await request())
      setError(null)
      return true
    } catch (sendError) {
      // Any other error is a bug with a technical English message, which users must not see.
      const { code, message, cyclePath } = sendError instanceof ApiError
        ? sendError
        : new ApiError(ERROR_CODES.INTERNAL, getErrorMessage(ERROR_CODES.INTERNAL))
      setError({ code, message, cyclePath, candidate })
      // The list may be old, and without a proper answer the change may still have been saved.
      // Not awaited: on a bad connection the buttons must not stay busy for another request.
      reload()
      return false
    } finally {
      isBusy.current = false
      setPending(null)
    }
  }

  return {
    pending,
    error,
    dismissError: () => setError(null),
    choose: (candidate) => send(candidate.id, () => delegationsApi.choose(candidate.id), candidate),
    cancel: () => send('CANCEL', () => delegationsApi.cancel()),
  }
}
