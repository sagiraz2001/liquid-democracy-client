import { useCallback, useRef } from 'react'
import { delegationsApi } from '../api/apiClient.js'
import { getNewestAnswer } from '../utils/delegation.js'
import { useEventStream } from './useEventStream.js'
import { useLiveData } from './useLiveData.js'

// Unlike a proposal, nothing here changes at a time that is known in advance.
const neverChanges = () => Infinity

/**
 * Everything the delegation page shows, kept up to date: `mine` is my delegate and who chose me, and
 * `people` is the list of colleagues. Both have the shape that useLiveData returns.
 */
export function useDelegationStream() {
  const mine = useLiveData(delegationsApi.mine, neverChanges, getNewestAnswer)
  const people = useLiveData(delegationsApi.candidates, neverChanges, getNewestAnswer)
  const { update, refresh: refreshMine, reload: reloadMine } = mine
  const { reload: reloadPeople } = people
  const isLoadingPeople = useRef(false)
  const mustLoadAgain = useRef(false)

  /**
   * Loads the list again, because any delegation can change who would create a cycle. Changes that arrive
   * during a request are covered by one more request after it, so many quick ones do not flood the server.
   */
  const refreshPeople = useCallback(async () => {
    mustLoadAgain.current = true
    if (isLoadingPeople.current) return
    isLoadingPeople.current = true
    while (mustLoadAgain.current) {
      mustLoadAgain.current = false
      await reloadPeople()
    }
    isLoadingPeople.current = false
  }, [reloadPeople])

  /** Puts a newer state on the page: a live event, or the answer to my own change. */
  const applyState = useCallback((state) => {
    update((current) => getNewestAnswer(current, state))
    refreshPeople()
  }, [update, refreshPeople])

  /** After a change that failed: an answer that is already on its way may be from before the change. */
  const reload = useCallback(() => Promise.all([reloadMine(), refreshPeople()]), [reloadMine, refreshPeople])

  const refresh = useCallback(() => Promise.all([refreshMine(), refreshPeople()]), [refreshMine, refreshPeople])

  const isLive = useEventStream({
    url: delegationsApi.streamUrl(), eventName: 'delegation', isEnabled: Boolean(mine.data), onEvent: applyState, refresh,
  })

  return { mine, people, isLive, applyState, reload }
}
