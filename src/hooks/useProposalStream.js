import { useCallback } from 'react'
import { proposalsApi } from '../api/apiClient.js'
import { useEventStream } from './useEventStream.js'

/**
 * Live results of one open proposal, and how my own vote counts in it.
 * `onResult` and `refresh` must come from useCallback. See useEventStream for the returned value.
 */
export function useProposalStream({ proposalId, isOpen, onResult, refresh }) {
  const handleEvent = useCallback((result) => {
    onResult(result)
    return result.status === 'CLOSED' || result.tally.isFinal
  }, [onResult])

  return useEventStream({
    url: proposalsApi.streamUrl(proposalId), eventName: 'tally', isEnabled: isOpen, onEvent: handleEvent, refresh,
  })
}
