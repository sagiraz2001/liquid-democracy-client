import {
  CODES_WITH_SERVER_MESSAGE, DELEGATION_ERROR_MESSAGES, DELEGATION_NETWORK_ERROR_MESSAGE, ERROR_CODES, NETWORK_ERROR_MESSAGE,
  PROPOSAL_ERROR_MESSAGES, VOTE_ERROR_MESSAGES, VOTE_NETWORK_ERROR_MESSAGE, getErrorMessage,
} from '../constants/errorCodes.js'
import { syncServerClock } from '../utils/serverClock.js'

const TIMEOUT_MS = 15000

/**
 * `message` is always Hebrew and safe to show. `code` is null when the server was not reached.
 * `cyclePath` lists the members of the cycle that a refused delegate would have closed.
 */
export class ApiError extends Error {
  constructor(code, message, cyclePath = null) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.cyclePath = cyclePath
  }
}

let handleSessionExpired = null

/** AuthContext registers here, so an expired session on any request signs the user out. */
export function setSessionExpiredHandler(handler) {
  handleSessionExpired = handler
}

function getUrl(path) {
  return (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080') + path
}

/** `messages` and `networkMessage` can replace the general Hebrew texts where clearer ones are needed. */
async function request(method, path, body, messages = {}, networkMessage = NETWORK_ERROR_MESSAGE) {
  const options = {
    method,
    // The browser stores and sends the HttpOnly session cookie. JavaScript never sees it.
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }
  if (body) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(getUrl(path), options)
  } catch {
    throw new ApiError(null, networkMessage)
  }

  // Some failures (such as a rejected CORS origin) are not JSON.
  const data = await response.json().catch(() => null)
  if (response.ok && data?.success) {
    if (data.serverTime) syncServerClock(data.serverTime)
    return data
  }

  // A proxy in front of the server may answer 429 without our JSON.
  const fallbackCode = response.status === 429 ? ERROR_CODES.TOO_MANY_ATTEMPTS : ERROR_CODES.INTERNAL
  const code = data?.errorCode ?? fallbackCode
  // AuthContext handles the answer of /auth/me itself, because only it knows if that answer is still relevant.
  if (code === ERROR_CODES.INVALID_TOKEN && path !== '/auth/me') {
    handleSessionExpired?.()
  }
  // The contract's `message` explains exactly what was rejected, in Hebrew.
  const serverMessage = CODES_WITH_SERVER_MESSAGE.includes(code) && data?.message
  throw new ApiError(code, serverMessage || messages[code] || getErrorMessage(code), data?.cyclePath)
}

/** A "success" without the data it promises is an error, so a page never works with missing values. */
function requireData(isComplete) {
  if (!isComplete) {
    throw new ApiError(ERROR_CODES.INTERNAL, getErrorMessage(ERROR_CODES.INTERNAL))
  }
}

/** Returns the user. A "success" without one is an error, so nobody is logged in by mistake. */
async function requestUser(method, path, body) {
  const { user } = await request(method, path, body)
  requireData(user)
  return user
}

export const authApi = {
  me: () => requestUser('GET', '/auth/me'),
  login: (credentials) => requestUser('POST', '/auth/login', credentials),
  register: (details) => requestUser('POST', '/auth/register', details),
  logout: () => request('POST', '/auth/logout'),
}

export const teamApi = {
  systemInfo: () => request('GET', '/get-system-info'),
  members: () => request('GET', '/get-team-members'),
}

async function requestProposal(method, path, body) {
  const { proposal, serverTime } = await request(method, path, body, PROPOSAL_ERROR_MESSAGES)
  requireData(proposal && hasVotes(proposal))
  return { ...proposal, serverTime }
}

function hasVotes({ tally, myVote }) {
  return Boolean(tally && myVote)
}

/** The answer has the new `status`, `tally` and `myVote`, and the `serverTime` they are correct for. */
async function requestVote(method, id, body) {
  const path = `/proposals/${encodeURIComponent(id)}/vote`
  const answer = await request(method, path, body, VOTE_ERROR_MESSAGES, VOTE_NETWORK_ERROR_MESSAGE)
  requireData(hasVotes(answer))
  return answer
}

export const proposalsApi = {
  /** Without a filter the parameter is left out: the server rejects an empty one. */
  list: async ({ status, topic } = {}) => {
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (topic) params.set('topic', topic)
    const query = params.size ? `?${params}` : ''
    const { proposals, counts } = await request('GET', `/proposals${query}`)
    requireData(Array.isArray(proposals) && proposals.every(hasVotes) && counts)
    return { proposals, counts }
  },
  /** `serverTime` is added to the proposal: the moment its status and results are correct for. */
  get: (id) => requestProposal('GET', `/proposals/${encodeURIComponent(id)}`),
  publish: (details) => requestProposal('POST', '/proposals', details),
  vote: (id, choice) => requestVote('PUT', id, { choice }),
  cancelVote: (id) => requestVote('DELETE', id),
  /** For EventSource, which opens its own connection. See useProposalStream. */
  streamUrl: (id) => getUrl(`/proposals/${encodeURIComponent(id)}/stream`),
}

/** My delegate, the chain behind them, and who delegates to me, correct for `serverTime`. */
async function requestDelegation(method, body, networkMessage) {
  const answer = await request(method, '/delegations/me', body, DELEGATION_ERROR_MESSAGES, networkMessage)
  const { delegate, outgoingChain, incoming, serverTime } = answer
  requireData(Array.isArray(outgoingChain) && Array.isArray(incoming?.directDelegators))
  return { delegate, outgoingChain, incoming, serverTime }
}

export const delegationsApi = {
  mine: () => requestDelegation('GET'),
  choose: (delegateId) => requestDelegation('PUT', { delegateId }, DELEGATION_NETWORK_ERROR_MESSAGE),
  cancel: () => requestDelegation('DELETE', undefined, DELEGATION_NETWORK_ERROR_MESSAGE),
  /** Everybody I could choose. The page filters the list itself, so typing sends no requests. */
  candidates: async () => {
    const { candidates, departments, serverTime } = await request('GET', '/delegations/candidates', undefined, DELEGATION_ERROR_MESSAGES)
    requireData(Array.isArray(candidates) && Array.isArray(departments))
    return { candidates, departments, serverTime }
  },
  /** For EventSource, which opens its own connection. See useDelegationStream. */
  streamUrl: () => getUrl('/delegations/stream'),
}
