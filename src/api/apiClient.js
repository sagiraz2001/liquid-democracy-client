import { ERROR_CODES, NETWORK_ERROR_MESSAGE, PROPOSAL_ERROR_MESSAGES, getErrorMessage } from '../constants/errorCodes.js'
import { syncServerClock } from '../utils/serverClock.js'

const TIMEOUT_MS = 15000

/** `message` is always Hebrew and safe to show. `code` is null when the server was not reached. */
export class ApiError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

let handleSessionExpired = null

/** AuthContext registers here, so an expired session on any request signs the user out. */
export function setSessionExpiredHandler(handler) {
  handleSessionExpired = handler
}

/** `messages` can replace the general Hebrew message of an error code where a clearer one is needed. */
async function request(method, path, body, messages = {}) {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'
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
    response = await fetch(baseUrl + path, options)
  } catch {
    throw new ApiError(null, NETWORK_ERROR_MESSAGE)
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
  // The contract's `message` explains exactly which value was rejected, in Hebrew.
  const serverMessage = code === ERROR_CODES.VALIDATION_FAILED && data?.message
  throw new ApiError(code, serverMessage || messages[code] || getErrorMessage(code))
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
  const { proposal } = await request(method, path, body, PROPOSAL_ERROR_MESSAGES)
  requireData(proposal)
  return proposal
}

export const proposalsApi = {
  /** Without a filter the parameter is left out: the server rejects an empty one. */
  list: async ({ status, topic } = {}) => {
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (topic) params.set('topic', topic)
    const query = params.size ? `?${params}` : ''
    const { proposals, counts } = await request('GET', `/proposals${query}`)
    requireData(Array.isArray(proposals) && counts)
    return { proposals, counts }
  },
  get: (id) => requestProposal('GET', `/proposals/${encodeURIComponent(id)}`),
  publish: (details) => requestProposal('POST', '/proposals', details),
}
