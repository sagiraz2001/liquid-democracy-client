import { VOTES } from '../constants/votes.js'

/** A whole percentage. With no eligible voters it is 0, not NaN. */
export function getPercent(count, total) {
  return total > 0 ? Math.round((count / total) * 100) : 0
}

/** The server's `tally`, arranged for the chart and the table. Counts are shown as they came. */
export function getResults(tally) {
  const { forDirect, forTotal, againstDirect, againstTotal, notCounted, eligibleVoters } = tally
  const counted = forTotal + againstTotal
  const rows = [
    { key: 'FOR', direct: forDirect, count: forTotal },
    { key: 'AGAINST', direct: againstDirect, count: againstTotal },
    { key: 'NOT_COUNTED', direct: null, count: notCounted },
  ]
  return {
    counted,
    eligibleVoters,
    participation: getPercent(counted, eligibleVoters),
    rows: rows.map((row) => ({ ...row, ...VOTES[row.key], percent: getPercent(row.count, eligibleVoters) })),
  }
}

/**
 * The verdict of a CLOSED proposal, in Hebrew. Only the totals decide, so delegated votes count too.
 * More votes For than Against are needed: a tie does not pass.
 */
export function getProposalOutcome({ forTotal, againstTotal }) {
  if (forTotal > againstTotal) {
    return { key: 'PASSED', label: 'ההצעה עברה', shortBadge: 'עברה', detail: `רוב קולות בעד (${forTotal} מול ${againstTotal})` }
  }
  if (againstTotal > forTotal) {
    return { key: 'REJECTED', label: 'ההצעה נדחתה', shortBadge: 'נדחתה', detail: `רוב קולות נגד (${againstTotal} מול ${forTotal})` }
  }
  if (forTotal > 0) {
    return { key: 'TIE', label: 'תיקו — ההצעה לא עברה', shortBadge: 'תיקו', detail: `שוויון קולות בעד ונגד (${forTotal} מול ${againstTotal})` }
  }
  return { key: 'NO_VOTES', label: 'לא התקבלו קולות', shortBadge: 'ללא קולות', detail: 'ההצעה נסגרה ללא הצבעות' }
}

function isOlder(time, otherTime) {
  return Date.parse(time) < Date.parse(otherTime)
}

/** The moment `myVote` is correct for. Live updates move `serverTime` forward, but say nothing about my vote. */
function getMyVoteTime(proposal) {
  return proposal.myVoteTime ?? proposal.serverTime
}

/**
 * Chooses between the proposal on the page and one that was just loaded. Answers can arrive out of order,
 * and `serverTime` tells which is newer: separately for the results and for my vote.
 */
export function getNewestProposal(current, next) {
  if (!isOlder(next.serverTime, current.serverTime)) return next
  if (isOlder(next.serverTime, getMyVoteTime(current))) return current
  return { ...current, myVote: next.myVote, myVoteTime: next.serverTime }
}

/** Puts a vote answer or a live update into the proposal. Older results never replace newer ones. */
export function applyResult(proposal, { status, tally, myVote, serverTime }) {
  const vote = myVote
    ? { myVote, myVoteTime: serverTime }
    : { myVote: proposal.myVote, myVoteTime: getMyVoteTime(proposal) }
  if (isOlder(serverTime, proposal.serverTime)) return { ...proposal, ...vote }
  return { ...proposal, status, tally, serverTime, ...vote }
}
