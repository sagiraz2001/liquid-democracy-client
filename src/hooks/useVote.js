import { useRef, useState } from 'react'
import { ApiError, proposalsApi } from '../api/apiClient.js'
import { ERROR_CODES, getErrorMessage } from '../constants/errorCodes.js'

// The page shows an old state: the voting has not started, has ended, or the proposal is gone.
const OUTDATED_PAGE_CODES = [ERROR_CODES.VOTING_NOT_STARTED, ERROR_CODES.VOTING_ENDED, ERROR_CODES.NOT_FOUND]
// The vote may have been saved although no proper answer arrived. `null` means no answer at all.
const UNKNOWN_RESULT_CODES = [null, ERROR_CODES.DATABASE, ERROR_CODES.INTERNAL]

/** With a delegate the vote goes back to them at once, also when nobody in the chain has voted yet. */
function getCancelNotice({ myVote: { path = [] } }) {
  return path.length > 1 ? 'ההצבעה האישית בוטלה, והקול חזר לנציג שלך.' : 'ההצבעה האישית בוטלה.'
}

/**
 * Votes and cancels, one request at a time. `pending` is 'FOR', 'AGAINST', 'CANCEL' or null.
 * `onAnswer` receives the server's answer, and `reload` loads the proposal again.
 */
export function useVote(proposalId, onAnswer, reload) {
  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  // State changes only on the next render, so a second fast click needs a lock that changes at once.
  const isBusy = useRef(false)

  async function send(action, request, getNotice = () => '') {
    if (isBusy.current) return
    isBusy.current = true
    setPending(action)
    setError('')
    setNotice('')
    try {
      const answer = await request()
      onAnswer(answer)
      setNotice(getNotice(answer))
    } catch (sendError) {
      // Any other error is a bug with a technical English message, which users must not see.
      setError(sendError instanceof ApiError ? sendError.message : getErrorMessage(ERROR_CODES.INTERNAL))
      if (OUTDATED_PAGE_CODES.includes(sendError.code)) await reload()
      // Not awaited: on a bad connection the buttons must not stay busy for another request.
      if (UNKNOWN_RESULT_CODES.includes(sendError.code)) reload()
    } finally {
      isBusy.current = false
      setPending(null)
    }
  }

  return {
    pending,
    error,
    notice,
    vote: (choice) => send(choice, () => proposalsApi.vote(proposalId, choice)),
    cancel: () => send('CANCEL', () => proposalsApi.cancelVote(proposalId), getCancelNotice),
  }
}
