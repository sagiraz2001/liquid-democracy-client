import { isOlder } from './serverClock.js'

/** Chooses between the delegations on the page and ones that just arrived. Answers can arrive out of order. */
export function getNewestAnswer(current, next) {
  return isOlder(next.serverTime, current.serverTime) ? current : next
}

const normalize = (text) => (text ?? '').trim().toLowerCase()

/** Colleagues whose name, department or email contains `query`. An empty `department` means all of them. */
export function filterCandidates(candidates, { query, department }) {
  const wanted = normalize(query)
  return candidates.filter((candidate) => {
    if (department && candidate.department !== department) return false
    return [candidate.fullName, candidate.department, candidate.email].some((text) => normalize(text).includes(wanted))
  })
}
