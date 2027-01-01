import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { vi } from 'vitest'
import App from '../App.jsx'

export const USER = { id: 1, email: 'dana@airflow.co.il', fullName: 'דנה לוי', department: 'מטה והנהלה' }
export const PASSWORD = 'AirFlow@2026'

export function reply(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}
export const ok = (payload = {}) => reply(200, { success: true, errorCode: null, ...payload })
export const fail = (status, errorCode) => reply(status, { success: false, errorCode })

/** Results as the server sends them. Without `delegatedFor` and `delegatedAgainst` everybody voted personally. */
export function makeTally({
  votesFor = 0, votesAgainst = 0, delegatedFor = 0, delegatedAgainst = 0, eligibleVoters = 20, isFinal = false,
} = {}) {
  return {
    forDirect: votesFor - delegatedFor, forTotal: votesFor,
    againstDirect: votesAgainst - delegatedAgainst, againstTotal: votesAgainst,
    notCounted: eligibleVoters - votesFor - votesAgainst, eligibleVoters, isFinal,
  }
}

/** One step of a vote path, as in section 6 of the contract. */
export const step = (userId, fullName, role, choice = null) => ({ userId, fullName, department: 'הנדסה', role, choice })

/** My vote with no delegate: a personal choice, or nothing. `fields` replaces parts of it. */
export function makeMyVote(choice = null, fields = {}) {
  return {
    status: choice ? 'VOTED_DIRECT' : 'NOT_COUNTED', choice, wasEligible: true, overrodeDelegation: false,
    notCountedReason: choice ? null : 'NO_DELEGATE', stoppedByOverride: false,
    path: [step(USER.id, USER.fullName, 'YOU', choice)], ...fields,
  }
}

/** One proposal as the server sends it. Times are given in milliseconds from now. */
export function makeProposal({ opensIn = -3600000, closesIn = 3600000, ...fields } = {}) {
  const at = (offset) => new Date(Date.now() + offset).toISOString()
  const status = opensIn > 0 ? 'SCHEDULED' : closesIn > 0 ? 'OPEN' : 'CLOSED'
  return {
    id: 1, title: 'הארכת המנוחה בין טיסות', description: 'הצעה להאריך את זמן המנוחה בין טיסות לילה.',
    topic: 'SAFETY', status, createdByName: 'נועה כהן', createdByDepartment: 'תחזוקה', isMine: false,
    opensAt: at(opensIn), closesAt: at(closesIn), createdAt: at(Math.min(opensIn, 0) - 60000),
    tally: makeTally({ isFinal: status === 'CLOSED' }), myVote: makeMyVote(), ...fields,
  }
}

/** The answer of GET /proposals: filters like the server, and counts everything. */
export function listReply(proposals, url = 'http://localhost/') {
  const { searchParams } = new URL(url)
  const matches = (field) => (proposal) => !searchParams.has(field) || proposal[field] === searchParams.get(field)
  const count = (status) => proposals.filter((proposal) => proposal.status === status).length
  return ok({
    proposals: proposals.filter(matches('status')).filter(matches('topic')),
    counts: { open: count('OPEN'), scheduled: count('SCHEDULED'), closed: count('CLOSED'), total: proposals.length },
    serverTime: new Date().toISOString(),
  })
}

/** Fake server. `overrides` maps a path to a function that returns a Response or a Promise of one. */
export function mockServer(overrides = {}) {
  const routes = {
    '/auth/me': () => fail(401, 8),
    '/auth/login': () => ok({ user: USER }),
    '/auth/register': () => ok({ user: USER }),
    '/auth/logout': () => ok(),
    '/get-system-info': () => ok({ teamName: 'sagi_noa_team' }),
    '/get-team-members': () => ok({ teamMembers: ['Sagi Raz', 'Noa Attali'] }),
    '/proposals': () => listReply([]),
    ...overrides,
  }
  const fetchMock = vi.fn(async (url, options) => routes[new URL(url).pathname](options, url))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** The [url, options] pairs sent to one path. */
export function callsTo(fetchMock, path) {
  return fetchMock.mock.calls.filter(([url]) => new URL(url).pathname === path)
}
export function bodyOf([, options]) {
  return JSON.parse(options.body)
}

/** Like the object grecaptcha.execute() really returns: then() only, with no catch() or finally(). */
export function googlePromise(promise) {
  return { then: (onDone, onError) => googlePromise(promise.then(onDone, onError)) }
}

/** Every path since renderApp, so a test also sees one that was replaced at once. */
export const visitedPaths = []

function LocationProbe() {
  const { pathname, search } = useLocation()
  visitedPaths.push(pathname)
  return <output data-testid="location">{pathname + search}</output>
}

export function renderApp(path = '/') {
  visitedPaths.length = 0
  const user = userEvent.setup()
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationProbe />
    </MemoryRouter>,
  )
  return { user, ...view }
}

/**
 * Fake server with real accounts, for whole journeys. Like the HttpOnly cookie, the session lives
 * here, where the page cannot read it. `setSession(null)` simulates a revoked session, and
 * `setSession(email)` a login in another tab. `proposals` are readable only while logged in.
 */
export function mockAccountServer(accounts = {}, proposals = []) {
  let session = null
  const readBody = (options) => JSON.parse(options.body)
  const answer = {
    '/auth/me': () => (session ? ok({ user: accounts[session].user }) : fail(401, 8)),
    '/auth/login': (options) => {
      const { email, password } = readBody(options)
      if (accounts[email]?.password !== password) return fail(401, 5)
      session = email
      return ok({ user: accounts[email].user })
    },
    '/auth/register': (options) => {
      const { email, password, fullName, department } = readBody(options)
      if (accounts[email]) return fail(409, 4)
      accounts[email] = { password, user: { id: Object.keys(accounts).length + 1, email, fullName, department } }
      session = email
      return ok({ user: accounts[email].user })
    },
    '/auth/logout': () => {
      session = null
      return ok()
    },
    '/get-system-info': () => ok({ teamName: 'sagi_noa_team' }),
    '/get-team-members': () => ok({ teamMembers: ['Sagi Raz', 'Noa Attali'] }),
    '/proposals': (options, url) => (session ? listReply(proposals, url) : fail(401, 8)),
  }
  function answerProposal(pathname) {
    if (!session) return fail(401, 8)
    const proposal = proposals.find(({ id }) => pathname === `/proposals/${id}`)
    return proposal ? ok({ proposal, serverTime: new Date().toISOString() }) : fail(404, 9)
  }
  const server = vi.fn(async (url, options) => {
    const { pathname } = new URL(url)
    return pathname.startsWith('/proposals/') ? answerProposal(pathname) : answer[pathname](options, url)
  })
  vi.stubGlobal('fetch', server)
  return { server, setSession: (email) => { session = email } }
}
