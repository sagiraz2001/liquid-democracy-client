import { ERROR_CODES, NETWORK_ERROR_MESSAGE, getErrorMessage } from '../constants/errorCodes.js'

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

async function request(method, path, body) {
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
    return data
  }

  // A proxy in front of the server may answer 429 without our JSON.
  const fallbackCode = response.status === 429 ? ERROR_CODES.TOO_MANY_ATTEMPTS : ERROR_CODES.INTERNAL
  const code = data?.errorCode ?? fallbackCode
  // AuthContext handles the answer of /auth/me itself, because only it knows if that answer is still relevant.
  if (code === ERROR_CODES.INVALID_TOKEN && path !== '/auth/me') {
    handleSessionExpired?.()
  }
  throw new ApiError(code, getErrorMessage(code))
}

/** Returns the user. A "success" without one is an error, so nobody is logged in by mistake. */
async function requestUser(method, path, body) {
  const { user } = await request(method, path, body)
  if (!user) {
    throw new ApiError(ERROR_CODES.INTERNAL, getErrorMessage(ERROR_CODES.INTERNAL))
  }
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
