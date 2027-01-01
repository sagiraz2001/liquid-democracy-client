// The Stage 3 client test plan. Every name starts with its case ID (VFE-01 to VFE-26).
// VFE-20 and VFE-25, and the layout parts of others, need a real browser: jsdom has no layout.
// VFE-22 and VFE-23 are the existing suites. The motion cases are in voting-motion.e2e.test.jsx.
import { readFileSync, readdirSync } from 'node:fs'
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getArcs } from '../../components/voting/ResultsDonutChart.jsx'
import { applyResult, getNewestProposal, getResults } from '../../utils/results.js'
import { syncServerClock } from '../../utils/serverClock.js'
import { FakeEventSource } from '../fakeEventSource.js'
import {
  USER, bodyOf, callsTo, fail, listReply, makeMyVote, makeProposal, makeTally, mockServer, ok, renderApp, reply, visitedPaths,
} from '../helpers.jsx'

const MINUTE = 60000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const PATH = '/proposals/7'
const VOTE_PATH = `${PATH}/vote`
const now = () => new Date().toISOString()
const location = () => screen.getByTestId('location').textContent
const tick = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const button = (name) => screen.getByRole('button', { name })
const findButton = (name) => screen.findByRole('button', { name })
const card = (title) => screen.getByRole('heading', { level: 2, name: title }).closest('section')
const slice = (key) => document.querySelector(`[data-slice="${key}"]`)
const row = (key) => document.querySelector(`[data-row="${key}"]`)
const cells = (key) => [...row(key).children].map((cell) => cell.textContent.trim())
/** The text in the middle of the ring. */
const readout = () => slice('FOR').closest('svg').nextElementSibling.textContent
const votesSent = (server) => callsTo(server, VOTE_PATH)
const deferred = () => {
  let resolve
  const promise = new Promise((done) => { resolve = done })
  return { promise, resolve }
}

/** A server with one proposal that remembers this member's vote. `others` are the votes of everyone else. */
function serveProposal(fields = {}, { others = { votesFor: 4, votesAgainst: 2 }, choice = null, ...overrides } = {}) {
  const proposal = makeProposal({ id: 7, ...fields })
  const state = { choice, others, status: null }
  const current = () => {
    const status = state.status ?? proposal.status
    const { votesFor, votesAgainst } = state.others
    const tally = makeTally({
      votesFor: votesFor + (state.choice === 'FOR' ? 1 : 0),
      votesAgainst: votesAgainst + (state.choice === 'AGAINST' ? 1 : 0),
      isFinal: status === 'CLOSED',
    })
    return { status, tally, myVote: makeMyVote(state.choice) }
  }
  const server = mockServer({
    '/auth/me': () => ok({ user: USER }),
    '/proposals': (options, url) => listReply([{ ...proposal, ...current() }], url),
    [PATH]: () => ok({ proposal: { ...proposal, ...current() }, serverTime: now() }),
    [VOTE_PATH]: (options) => {
      state.choice = options.method === 'PUT' ? bodyOf([null, options]).choice : null
      return ok({ proposalId: 7, ...current(), serverTime: now() })
    },
    ...overrides,
  })
  return { server, state }
}

function liveEvent({ status = 'OPEN', serverTime = now(), ...votes } = {}) {
  return { proposalId: 7, status, tally: makeTally({ isFinal: status === 'CLOSED', ...votes }), serverTime }
}

let consoleError
beforeEach(() => {
  syncServerClock(now())
  consoleError = vi.spyOn(console, 'error')
  vi.stubGlobal('alert', vi.fn())
  vi.stubGlobal('confirm', vi.fn())
})
afterEach(async () => {
  if (vi.isFakeTimers()) {
    // framer-motion waits for its next frame. Without this it would wait forever, also in the next test.
    cleanup()
    await vi.advanceTimersByTimeAsync(500)
  }
  expect(consoleError).not.toHaveBeenCalled()
  expect(alert).not.toHaveBeenCalled()
  expect(confirm).not.toHaveBeenCalled()
  expect(localStorage).toHaveLength(0)
  expect(sessionStorage).toHaveLength(0)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('A. Voting', () => {
  it('VFE-01 votes For: one request, and the strip, ring, table and cancel button follow', async () => {
    const { server } = serveProposal()
    const { user } = renderApp(PATH)
    await user.click(await findButton('בעד'))
    expect(await screen.findByText('הצבעת ישירות: בעד')).toBeInTheDocument()

    expect(votesSent(server)).toHaveLength(1)
    const [, options] = votesSent(server)[0]
    expect(options.method).toBe('PUT')
    expect(JSON.parse(options.body)).toEqual({ choice: 'FOR' })
    expect(options.credentials).toBe('include')

    expect(button('בעד')).toHaveAttribute('aria-pressed', 'true')
    expect(button('נגד')).toHaveAttribute('aria-pressed', 'false')
    await waitFor(() => expect(cells('FOR')).toEqual(['בעד', '5', '0', '5', '25%']))
    await waitFor(() => expect(readout()).toBe('7 / 2035% נספרו'))
    expect(slice('FOR')).toHaveAttribute('aria-label', 'בעד: 5 עובדי AirFlow, 25%')
    expect(button('ביטול ההצבעה האישית')).toBeInTheDocument()
  })

  it('VFE-02 switches to Against', async () => {
    const { server } = serveProposal({}, { choice: 'FOR' })
    const { user } = renderApp(PATH)
    expect(await screen.findByText('הצבעת ישירות: בעד')).toBeInTheDocument()
    await user.click(button('נגד'))
    expect(await screen.findByText('הצבעת ישירות: נגד')).toBeInTheDocument()
    expect(votesSent(server).map(bodyOf)).toEqual([{ choice: 'AGAINST' }])
    await waitFor(() => expect(cells('FOR')[3]).toBe('4'))
    await waitFor(() => expect(cells('AGAINST')[3]).toBe('3'))
    await waitFor(() => expect(screen.queryByText('הצבעת ישירות: בעד')).not.toBeInTheDocument())
  })

  it('VFE-03 does nothing when the selected choice is pressed again', async () => {
    const { server } = serveProposal({}, { choice: 'AGAINST' })
    const { user } = renderApp(PATH)
    await user.click(await findButton('נגד'))
    await user.click(button('נגד'))
    expect(votesSent(server)).toHaveLength(0)
    expect(button('נגד')).toHaveAttribute('aria-pressed', 'true')
  })

  it('VFE-04 cancels the vote, says so quietly, and hides the cancel button', async () => {
    const { server } = serveProposal({}, { choice: 'FOR' })
    const { user } = renderApp(PATH)
    await user.click(await findButton('ביטול ההצבעה האישית'))
    expect(await screen.findByText('הקול שלך טרם נספר')).toBeInTheDocument()
    expect(screen.getByText('ההצבעה האישית בוטלה.')).toHaveAttribute('role', 'status')
    expect(votesSent(server)[0][1].method).toBe('DELETE')
    expect(votesSent(server)[0][1].body).toBeUndefined()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'ביטול ההצבעה האישית' })).not.toBeInTheDocument())
    expect(button('בעד')).toHaveAttribute('aria-pressed', 'false')
    await waitFor(() => expect(cells('FOR')[3]).toBe('4'))
  })

  it.each([
    ['בעד', 'PUT'], ['נגד', 'PUT'], ['ביטול ההצבעה האישית', 'DELETE'],
  ])('VFE-05 sends one request for many fast clicks that start with %s', async (first, method) => {
    const answer = deferred()
    const choice = method === 'DELETE' ? 'FOR' : null
    const { server } = serveProposal({}, { choice, [VOTE_PATH]: () => answer.promise })
    renderApp(PATH)
    const target = await findButton(first)
    const className = target.className.match(/\bh-\d+/)[0]
    // Without waiting for a render between the clicks, as with a real double click.
    act(() => {
      fireEvent.click(target)
      fireEvent.click(target)
      fireEvent.click(button('נגד'))
      fireEvent.click(button('בעד'))
    })
    for (const name of ['בעד', 'נגד', first]) fireEvent.click(button(name))
    await waitFor(() => expect(button(first)).toHaveAttribute('aria-busy', 'true'))
    expect(votesSent(server)).toHaveLength(1)
    expect(votesSent(server)[0][1].method).toBe(method)
    expect(button(first).className).toContain(className)
    expect(button('בעד')).toHaveAttribute('aria-disabled', 'true')

    await act(async () => answer.resolve(ok({ status: 'OPEN', tally: makeTally({ votesFor: 1 }), myVote: makeMyVote('FOR'), serverTime: now() })))
    expect(button('בעד')).not.toHaveAttribute('aria-disabled')
    expect(document.querySelector('[aria-busy="true"]')).toBeNull()
  })

  it('VFE-06 shows a scheduled proposal calmly: no buttons, ring or connection', async () => {
    serveProposal({ opensIn: DAY, closesIn: 3 * DAY })
    renderApp(PATH)
    expect(await screen.findByText('ההצבעה טרם נפתחה. ניתן לקרוא את ההצעה כעת, ואפשרויות ההצבעה ייפתחו אוטומטית עם תחילת ההצבעה.')).toBeInTheDocument()
    expect(within(card('תוצאות ההצבעה')).getByText('ספירת הקולות תתחיל אוטומטית עם פתיחת ההצבעה.')).toBeInTheDocument()
    expect(document.querySelector('[aria-pressed], [data-slice], table')).toBeNull()
    expect(FakeEventSource.all).toHaveLength(0)
  })

  it.each([
    ['FOR', 'הצבעת בהצעה זו: בעד'], ['AGAINST', 'הצבעת בהצעה זו: נגד'], [null, 'לא הצבעת בהצעה זו'],
  ])('VFE-07 locks a closed proposal (vote: %s)', async (choice, text) => {
    serveProposal({ opensIn: -9 * DAY, closesIn: -DAY }, { choice })
    renderApp(PATH)
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.getByText('מועד ההצבעה הסתיים והקולות נעולים.')).toBeInTheDocument()
    const results = card('תוצאות סופיות')
    expect(within(results).getByText('תוצאה נעולה')).toBeInTheDocument()
    expect(results).toHaveTextContent('מתוך 20 עובדי AirFlow · ספירה נעולה למועד הסגירה')
    expect(document.querySelector('[aria-pressed]')).toBeNull()
    expect(screen.queryByRole('button', { name: 'ביטול ההצבעה האישית' })).not.toBeInTheDocument()
    expect(screen.queryByText('שידור חי')).not.toBeInTheDocument()
    expect(FakeEventSource.all).toHaveLength(0)
  })
})

describe('B. Failures', () => {
  it.each([['בעד', null], ['ביטול ההצבעה האישית', 'FOR']])('VFE-08 %s a moment too late: explains, and moves to the closed state', async (name, choice) => {
    const message = 'מועד ההצבעה הסתיים ולא ניתן לשנות את הקול.'
    const { server, state } = serveProposal({}, {
      choice,
      [VOTE_PATH]: () => {
        state.status = 'CLOSED'
        return reply(409, { success: false, errorCode: 12, message })
      },
    })
    const { user } = renderApp(PATH)
    await user.click(await findButton(name))
    expect(await screen.findByRole('heading', { level: 2, name: 'תוצאות סופיות' })).toBeInTheDocument()
    expect(await screen.findByText(message)).toBeInTheDocument()
    await waitFor(() => expect(document.querySelector('[aria-pressed]')).toBeNull())
    expect(callsTo(server, PATH)).toHaveLength(2)
    expect(FakeEventSource.active).toHaveLength(0)
  })

  const FAILURES = [
    ['429', () => reply(429, { success: false, errorCode: 13, message: 'יותר מדי שינויי הצבעה. נסו שוב בעוד דקה.' }), 'יותר מדי שינויי הצבעה. נסו שוב בעוד דקה.'],
    ['429 from a proxy', () => new Response('Too many', { status: 429 }), 'יותר מדי שינויי הצבעה. נסו שוב בעוד דקה.'],
    ['500', () => fail(500, 10), 'הבחירה לא נשמרה בגלל תקלה בשרת. נסו שוב בעוד רגע.'],
    ['500 of the database', () => fail(500, 1), 'הבחירה לא נשמרה בגלל תקלה בשרת. נסו שוב בעוד רגע.'],
    ['502 page', () => new Response('<html>Bad gateway</html>', { status: 502 }), 'הבחירה לא נשמרה בגלל תקלה בשרת. נסו שוב בעוד רגע.'],
    ['an answer without results', () => ok(), 'שגיאת שרת בלתי צפויה, נא לנסות שוב.'],
    ['a lost connection', () => { throw new TypeError('Failed to fetch') }, 'לא התקבלה תשובה מהשרת, וייתכן שהבחירה לא נשמרה. בדקו את החיבור ונסו שוב.'],
  ]
  it.each(FAILURES.flatMap((failure) => [['בעד', ...failure], ['ביטול ההצבעה האישית', ...failure]]))('VFE-09 %s with %s: words about voting, and another try works', async (name, kind, failure, message) => {
    let isBroken = true
    const saved = name === 'בעד' ? 'FOR' : null
    const answer = () => ok({ status: 'OPEN', tally: makeTally(), myVote: makeMyVote(saved), serverTime: now() })
    serveProposal({}, { choice: saved ? 'AGAINST' : 'FOR', [VOTE_PATH]: () => (isBroken ? failure() : answer()) })
    const { user } = renderApp(PATH)
    await user.click(await findButton(name))
    const alertBox = await within(card('הקול שלי')).findByRole('alert')
    expect(alertBox).toHaveTextContent(message)
    expect(alertBox.textContent).not.toMatch(/[a-z]{3}|התחבר|פורסמו|\d{3}/i)
    expect(document.querySelector('[aria-busy="true"], [aria-disabled]')).toBeNull()
    expect(location()).toBe(PATH)

    isBroken = false
    await user.click(button(name))
    expect(await screen.findByText(saved ? 'הצבעת ישירות: בעד' : 'הקול שלך טרם נספר')).toBeInTheDocument()
    await waitFor(() => expect(within(card('הקול שלי')).queryByRole('alert')).not.toBeInTheDocument())
  })

  it('VFE-09 finds out by itself that a vote was saved although the answer was lost', async () => {
    const { server, state } = serveProposal({}, {
      [VOTE_PATH]: () => {
        state.choice = 'FOR'
        throw new TypeError('Failed to fetch')
      },
    })
    const { user } = renderApp(PATH)
    await user.click(await findButton('בעד'))
    expect(await screen.findByText('הצבעת ישירות: בעד')).toBeInTheDocument()
    expect(callsTo(server, PATH)).toHaveLength(2)
    expect(votesSent(server)).toHaveLength(1)
  })

  it.each([
    ['voting', 'בעד', 'PUT'], ['cancelling', 'ביטול ההצבעה האישית', 'DELETE'],
  ])('VFE-19 an expired session while %s leads once to /login, and back to a clean dashboard', async (action, name) => {
    const { server } = serveProposal({}, { choice: name === 'בעד' ? null : 'FOR', [VOTE_PATH]: () => fail(401, 8) })
    const { user } = renderApp(PATH)
    await user.click(await findButton(name))
    expect(await screen.findByRole('heading', { name: 'כניסה למערכת' })).toBeInTheDocument()
    expect(location()).toBe('/login')
    expect(visitedPaths.filter((path, index) => path !== visitedPaths[index - 1])).toEqual([PATH, '/login'])
    expect(FakeEventSource.active).toHaveLength(0)

    await user.type(screen.getByLabelText('אימייל'), USER.email)
    await user.type(screen.getByLabelText('סיסמה'), 'AirFlow@2026')
    await user.click(button('התחברות'))
    await screen.findByRole('heading', { name: /שלום/ })
    expect(location()).toBe('/')
    server.mock.calls.forEach(([, options]) => expect(options.credentials).toBe('include'))
  })
})

describe('C. Live results', () => {
  async function openLive(fields, options) {
    const served = serveProposal(fields, options)
    const view = renderApp(PATH)
    await screen.findByRole('heading', { level: 2, name: 'תוצאות בזמן אמת' })
    await waitFor(() => expect(FakeEventSource.all).toHaveLength(1))
    act(() => FakeEventSource.last.connect())
    return { ...served, ...view }
  }

  it('VFE-10 updates the numbers in place, without a new request or a new chart', async () => {
    const scroll = vi.spyOn(window, 'scrollTo')
    const { server } = await openLive()
    expect(FakeEventSource.all).toHaveLength(1)
    expect(FakeEventSource.last.url).toBe('http://localhost:8080/proposals/7/stream')
    expect(FakeEventSource.last.options).toEqual({ withCredentials: true })
    expect(await screen.findByText('שידור חי')).toBeInTheDocument()

    const chart = slice('FOR').ownerSVGElement
    const slices = ['FOR', 'AGAINST', 'NOT_COUNTED'].map(slice)
    const requests = server.mock.calls.length
    scroll.mockClear()
    for (const votesFor of [5, 9, 12]) act(() => FakeEventSource.last.send(liveEvent({ votesFor, votesAgainst: 3 })))
    await waitFor(() => expect(cells('FOR')).toEqual(['בעד', '12', '0', '12', '60%']))
    await waitFor(() => expect(readout()).toBe('15 / 2075% נספרו'))
    expect(cells('NOT_COUNTED')).toEqual(['טרם נספרו', '—', '—', '5', '25%'])
    expect(slice('FOR').ownerSVGElement).toBe(chart)
    expect(['FOR', 'AGAINST', 'NOT_COUNTED'].map(slice)).toEqual(slices)
    expect(server.mock.calls).toHaveLength(requests)
    expect(scroll).not.toHaveBeenCalled()
    // An event is the same for everybody, so it never changes "my vote".
    expect(screen.getByText('הקול שלך טרם נספר')).toBeInTheDocument()
  })

  it('VFE-10 ignores results that arrive late', async () => {
    await openLive()
    act(() => FakeEventSource.last.send(liveEvent({ votesFor: 9 })))
    act(() => FakeEventSource.last.send(liveEvent({ votesFor: 1, serverTime: new Date(Date.now() - 5000).toISOString() })))
    await waitFor(() => expect(cells('FOR')[3]).toBe('9'))
    const current = { ...makeProposal(), serverTime: '2027-01-01T10:00:01Z', myVote: makeMyVote('FOR') }
    const older = { ...current, serverTime: '2027-01-01T10:00:00.900Z', myVote: makeMyVote() }
    expect(getNewestProposal(current, older)).toBe(current)
    expect(getNewestProposal(older, current)).toBe(current)
    // My vote has its own time. One from another tab still counts, beside the newer results.
    const live = applyResult(older, { status: 'OPEN', tally: makeTally({ votesFor: 8 }), serverTime: '2027-01-01T10:00:05Z' })
    const both = getNewestProposal(live, { ...current, tally: makeTally({ votesFor: 1 }) })
    expect([both.myVote.choice, both.tally.forTotal]).toEqual(['FOR', 8])
    expect(getNewestProposal(both, older)).toBe(both)
    // A vote answer that is older than the results, but newer than my vote, changes only my vote.
    const answer = { status: 'OPEN', tally: makeTally({ votesFor: 3 }), myVote: makeMyVote('AGAINST'), serverTime: '2027-01-01T10:00:02Z' }
    const merged = applyResult(both, answer)
    expect(merged.myVote.choice).toBe('AGAINST')
    expect(merged.tally).toBe(both.tally)
    // And one that is older than my vote changes nothing: since Stage 4 every live update tells my vote too.
    expect(applyResult(current, { ...answer, serverTime: older.serverTime }).myVote.choice).toBe('FOR')
  })

  it('VFE-11 closes the connection and the voting on the final event', async () => {
    const { state } = await openLive({}, { choice: 'FOR' })
    const source = FakeEventSource.last
    const chart = slice('FOR').ownerSVGElement
    state.status = 'CLOSED'
    act(() => {
      source.send(liveEvent({ status: 'CLOSED', votesFor: 8, votesAgainst: 3 }))
      expect(source.readyState).toBe(FakeEventSource.CLOSED) // At once, before the page is drawn again.
    })
    expect(await screen.findByText('הצבעת בהצעה זו: בעד')).toBeInTheDocument()
    expect(await screen.findByText('תוצאה נעולה')).toBeInTheDocument()
    await waitFor(() => expect(document.querySelector('[aria-pressed]')).toBeNull())
    await waitFor(() => expect(cells('FOR')[3]).toBe('8'))
    expect(slice('FOR').ownerSVGElement).toBe(chart)
    expect(FakeEventSource.all).toHaveLength(1)
  })

  it('VFE-11 closes the connection when the page is left', async () => {
    const { user } = await openLive()
    await user.click(screen.getByRole('link', { name: 'חזרה להצעות' }))
    await screen.findByRole('heading', { name: /שלום/ })
    expect(FakeEventSource.all).toHaveLength(1)
    expect(FakeEventSource.active).toHaveLength(0)
  })

  it.each(['OPEN', 'CLOSED'])('VFE-11 disconnects while hidden, and first asks what happened on return (%s)', async (statusOnReturn) => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    const { server, state } = await openLive()
    const change = async (value) => {
      visibility.mockReturnValue(value)
      await act(async () => { fireEvent(document, new Event('visibilitychange')) })
    }
    await change('hidden')
    expect(FakeEventSource.active).toHaveLength(0)
    state.status = statusOnReturn
    state.others = { votesFor: 11, votesAgainst: 2 }
    const before = callsTo(server, PATH).length
    await change('visible')
    await waitFor(() => expect(cells('FOR')[3]).toBe('11'))
    expect(callsTo(server, PATH)).toHaveLength(before + 1)
    expect(FakeEventSource.active).toHaveLength(statusOnReturn === 'OPEN' ? 1 : 0)
    expect(FakeEventSource.all).toHaveLength(statusOnReturn === 'OPEN' ? 2 : 1)
  })

  it('VFE-12 refreshes calmly without a connection, and stops when it returns', async () => {
    vi.useFakeTimers()
    const { server, state } = serveProposal()
    const { unmount } = renderApp(PATH)
    await tick(100)
    act(() => FakeEventSource.last.connect())
    act(() => FakeEventSource.last.fail())
    await tick(10)
    expect(screen.getByText('עדכון אוטומטי')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    state.others = { votesFor: 9, votesAgainst: 2 }
    await tick(10000)
    await tick(500)
    expect(cells('FOR')[3]).toBe('9')
    expect(callsTo(server, PATH)).toHaveLength(2)
    expect(FakeEventSource.all).toHaveLength(1) // The browser itself reconnects.

    act(() => FakeEventSource.last.connect())
    await tick(500)
    expect(screen.getByText('שידור חי')).toBeInTheDocument()
    await tick(30000)
    expect(callsTo(server, PATH)).toHaveLength(2)

    act(() => FakeEventSource.last.fail())
    unmount()
    const total = server.mock.calls.length
    for (let i = 0; i < 10; i++) await tick(10000)
    expect(server.mock.calls).toHaveLength(total)
    expect(FakeEventSource.active).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('VFE-12 connects again after an error answer, one connection at a time', async () => {
    vi.useFakeTimers()
    serveProposal()
    renderApp(PATH)
    await tick(100)
    for (let attempt = 1; attempt <= 3; attempt++) {
      act(() => FakeEventSource.last.fail({ isFinal: true }))
      await tick(10000)
      expect(FakeEventSource.all).toHaveLength(attempt + 1)
      expect(FakeEventSource.active).toHaveLength(1)
    }
  })

  it('VFE-19 an error answer because of an expired session leads to /login', async () => {
    let isExpired = false
    const proposal = makeProposal({ id: 7 })
    await openLive({}, { [PATH]: () => (isExpired ? fail(401, 8) : ok({ proposal, serverTime: now() })) })
    isExpired = true
    act(() => FakeEventSource.last.fail({ isFinal: true }))
    expect(await screen.findByRole('heading', { name: 'כניסה למערכת' })).toBeInTheDocument()
    expect(location()).toBe('/login')
    expect(FakeEventSource.active).toHaveLength(0)
  })

  it.each([['ahead', 10 * MINUTE], ['behind', -10 * MINUTE]])('VFE-12 opens by the server clock when the device clock is 10 minutes %s', async (name, error) => {
    vi.useFakeTimers()
    const serverNow = () => Date.now() - error
    const opensAt = serverNow() + 5000
    const base = makeProposal({ id: 7, opensIn: HOUR, closesIn: DAY })
    const server = mockServer({
      '/auth/me': () => ok({ user: USER }),
      [PATH]: () => ok({
        proposal: { ...base, opensAt: new Date(opensAt).toISOString(), closesAt: new Date(opensAt + DAY).toISOString(), status: serverNow() >= opensAt ? 'OPEN' : 'SCHEDULED' },
        serverTime: new Date(serverNow()).toISOString(),
      }),
    })
    renderApp(PATH)
    await tick(100)
    expect(document.querySelector('[aria-pressed]')).toBeNull()
    expect(FakeEventSource.all).toHaveLength(0)
    for (let second = 0; second < 6; second++) await tick(1000)
    await tick(500) // The title of the previous state fades out.
    expect(button('בעד')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'תוצאות בזמן אמת' })).toBeInTheDocument()
    expect(FakeEventSource.active).toHaveLength(1)
    expect(callsTo(server, PATH)).toHaveLength(2)
  })

  it.each([300, 1000])('VFE-12 live updates every %i ms do not postpone the regular refresh forever', async (interval) => {
    vi.useFakeTimers()
    const { server } = serveProposal()
    renderApp(PATH)
    await tick(100)
    for (let time = 0; time < 65000; time += interval) {
      act(() => FakeEventSource.last.send(liveEvent({ votesFor: (time / 100) % 10 })))
      await tick(interval)
    }
    expect(callsTo(server, PATH)).toHaveLength(2)
  })

  it('VFE-13 shows the saved vote and results after a page refresh', async () => {
    const { server } = serveProposal()
    const first = renderApp(PATH)
    await first.user.click(await findButton('נגד'))
    await screen.findByText('הצבעת ישירות: נגד')
    first.unmount()
    renderApp(PATH)
    expect(await screen.findByText('הצבעת ישירות: נגד')).toBeInTheDocument()
    expect(cells('AGAINST')).toEqual(['נגד', '3', '0', '3', '15%'])
    server.mock.calls.forEach(([, options]) => expect(options.credentials).toBe('include'))
    FakeEventSource.all.forEach(({ options }) => expect(options.withCredentials).toBe(true))
  })
})

describe('D. The chart', () => {
  const CIRCUMFERENCE = 2 * Math.PI * 80
  const lengths = (votes) => getArcs(getResults(makeTally(votes))).map(({ length }) => length)

  it('VFE-14 draws every edge case correctly', () => {
    const expectLengths = (votes, expected) => lengths(votes).forEach((length, index) => expect(length).toBeCloseTo(expected[index]))
    expectLengths({ votesFor: 0 }, [0, 0, CIRCUMFERENCE])
    expectLengths({ votesFor: 20 }, [CIRCUMFERENCE, 0, 0])
    expectLengths({ votesAgainst: 20 }, [0, CIRCUMFERENCE, 0])
    expectLengths({ eligibleVoters: 0 }, [0, 0, CIRCUMFERENCE])
    const quarter = (CIRCUMFERENCE - 9) / 4
    expectLengths({ votesFor: 5, votesAgainst: 5 }, [quarter, quarter, 2 * quarter])
  })

  it.each([
    [{ votesFor: 1, eligibleVoters: 5000 }], [{ votesFor: 2500, votesAgainst: 1, eligibleVoters: 5000 }],
    [{ votesFor: 1, votesAgainst: 1, eligibleVoters: 1000 }], [{ votesFor: 999, votesAgainst: 1, eligibleVoters: 1000 }],
    [{ votesFor: 7, votesAgainst: 5 }],
  ])('VFE-14 slices never cover each other, not even a single vote: %j', (votes) => {
    const arcs = getArcs(getResults(makeTally(votes))).filter(({ length }) => length > 0)
    arcs.forEach(({ start, length }, index) => {
      expect(length).toBeGreaterThanOrEqual(4)
      const end = index < arcs.length - 1 ? arcs[index + 1].start : CIRCUMFERENCE + arcs[0].start
      expect(end - (start + length)).toBeCloseTo(3)
    })
  })

  it('VFE-14 the three parts always make the whole', () => {
    for (let votesFor = 0; votesFor <= 12; votesFor++) {
      for (let votesAgainst = 0; votesAgainst <= 12 - votesFor; votesAgainst++) {
        const { rows, counted, participation } = getResults(makeTally({ votesFor, votesAgainst, eligibleVoters: 12 }))
        expect(rows.reduce((sum, { count }) => sum + count, 0)).toBe(12)
        expect(counted + rows[2].count).toBe(12)
        rows.forEach(({ percent }) => expect(Number.isInteger(percent) && percent >= 0 && percent <= 100).toBe(true))
        expect(participation).toBe(Math.round((counted / 12) * 100))
      }
    }
  })

  it.each([
    [{ votesFor: 0 }, '0 / 200% נספרו'],
    [{ votesFor: 0, eligibleVoters: 0 }, '0 / 00% נספרו'],
    [{ votesFor: 20 }, '20 / 20100% נספרו'],
  ])('VFE-14 the middle of the ring for %j', async (votes, text) => {
    serveProposal({}, { [PATH]: () => ok({ proposal: makeProposal({ id: 7, tally: makeTally(votes) }), serverTime: now() }) })
    renderApp(PATH)
    await screen.findByRole('heading', { level: 2, name: 'תוצאות בזמן אמת' })
    expect(readout()).toBe(text)
    expect(screen.getByRole('main')).not.toHaveTextContent('NaN')
  })

  it.each([
    ['FOR', 'בעד420% מעובדי AirFlow'], ['AGAINST', 'נגד210% מעובדי AirFlow'], ['NOT_COUNTED', 'טרם נספרו1470% מעובדי AirFlow'],
  ])('VFE-15 connects slice and row %s in both directions', async (key, text) => {
    serveProposal()
    const { user } = renderApp(PATH)
    await screen.findByRole('heading', { level: 2, name: 'תוצאות בזמן אמת' })
    const summary = '6 / 2030% נספרו'
    const expectHighlight = async () => {
      await waitFor(() => expect(readout()).toBe(text))
      expect([...document.querySelectorAll('[data-highlighted]')].map(({ dataset }) => dataset.row)).toEqual([key])
      const others = ['FOR', 'AGAINST', 'NOT_COUNTED'].filter((other) => other !== key)
      await waitFor(() => others.forEach((other) => expect(slice(other).style.opacity).toBe('0.42')))
    }
    for (const target of [slice(key), row(key)]) {
      await user.hover(target)
      await expectHighlight()
      await user.unhover(target)
      await waitFor(() => expect(readout()).toBe(summary))
    }
    act(() => slice(key).focus())
    await expectHighlight()
    act(() => slice(key).blur())
    await waitFor(() => expect(readout()).toBe(summary))
    // A finger: it leaves the slice at the end of the tap, and the highlight stays.
    await user.pointer([{ keys: '[TouchA]', target: slice(key) }])
    await expectHighlight()
    expect(slice(key)).toHaveAttribute('tabindex', '0')
    expect(slice(key).getAttribute('aria-label')).toMatch(/עובדי AirFlow, \d+%$/)
  })

  it('VFE-15 an empty slice is not a keyboard stop', async () => {
    serveProposal({}, { others: { votesFor: 3, votesAgainst: 0 } })
    renderApp(PATH)
    await screen.findByRole('heading', { level: 2, name: 'תוצאות בזמן אמת' })
    expect(slice('AGAINST')).not.toHaveAttribute('tabindex')
    expect(slice('FOR')).toHaveAttribute('tabindex', '0')
  })
})

describe('E. Dashboard and texts', () => {
  const item = (title) => screen.getByRole('heading', { level: 3, name: title }).closest('article')

  it('VFE-17 shows the right summary on every kind of card', async () => {
    const closed = { opensIn: -9 * DAY, closesIn: -DAY }
    mockServer({
      '/auth/me': () => ok({ user: USER }),
      '/proposals': (options, url) => listReply([
        makeProposal({ id: 1, title: 'פתוחה בעד', isMine: true, tally: makeTally({ votesFor: 3, votesAgainst: 1 }), myVote: makeMyVote('FOR') }),
        makeProposal({ id: 2, title: 'פתוחה ריקה' }),
        makeProposal({ id: 3, title: 'עתידית', opensIn: DAY, closesIn: 2 * DAY }),
        makeProposal({ id: 4, title: 'סגורה נגד', ...closed, tally: makeTally({ votesFor: 2, votesAgainst: 6, isFinal: true }), myVote: makeMyVote('AGAINST') }),
        makeProposal({ id: 5, title: 'סגורה בלי קול', ...closed, tally: makeTally({ votesFor: 1, isFinal: true }) }),
      ], url),
    })
    renderApp('/')
    await screen.findByText('פתוחה בעד')
    const bar = (title) => item(title).querySelectorAll('[data-mini-bar]').length

    expect(item('פתוחה בעד')).toHaveTextContent('בעד 3 · נגד 1הצבעת: בעד')
    expect(bar('פתוחה בעד')).toBe(1)
    expect(item('פתוחה ריקה')).toHaveTextContent('טרם נספרו קולותטרם הצבעת')
    expect(bar('פתוחה ריקה')).toBe(0)
    expect(item('עתידית')).not.toHaveTextContent(/נספרו|הצבעת|בעד \d/)
    expect(bar('עתידית')).toBe(0)
    expect(item('סגורה נגד')).toHaveTextContent('בעד 2 · נגד 6הצבעת: נגד')
    expect(item('סגורה בלי קול')).toHaveTextContent('בעד 1 · נגד 0')
    expect(item('סגורה בלי קול')).not.toHaveTextContent('הצבעת')

    const mine = within(item('פתוחה בעד')).getByText('ההצעה שלי')
    expect(mine).toHaveClass('bg-ink/12', 'text-ink')
    expect(mine).not.toHaveClass('bg-ink')
    // The dashboard never opens a connection per card.
    expect(FakeEventSource.all).toHaveLength(0)
  })

  it('VFE-17 an old server without results is a clear error, not a broken page', async () => {
    const { tally, ...old } = makeProposal()
    expect(tally).toBeDefined()
    mockServer({ '/auth/me': () => ok({ user: USER }), '/proposals': (options, url) => listReply([old], url) })
    renderApp('/')
    expect(await screen.findByText(/ההצעות לא נטענו/)).toBeInTheDocument()
  })

  it.each([
    ['הקול שלי', 'ניתן להצביע בעד או נגד, לשנות בחירה או לבטל אותה בכל רגע כל עוד ההצבעה פתוחה.'],
    ['ביטול ההצבעה האישית', "ביטול ההצבעה מסיר את הבחירה האישית שלך — הקול יחזור למצב 'טרם נספר'."],
    ['תוצאות בזמן אמת', 'התוצאות מתעדכנות אוטומטית ברגע שעובדי AirFlow מצביעים, ללא צורך ברענון העמוד.'],
    ['דרך האצלה', 'קולות של עובדי AirFlow שזרמו לצד זה דרך נציג או שרשרת האצלה.'],
  ])('VFE-18 explains "%s" on hover, on a tap, and closes on Escape', async (label, text) => {
    serveProposal({}, { choice: 'FOR' })
    renderApp(PATH)
    const user = userEvent.setup()
    const help = await findButton(`הסבר: ${label}`)
    await user.click(help)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
    await user.unhover(help)
    await user.hover(help)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text)
  })

  it('VFE-18 never shows technical words to the user', async () => {
    const ui = ['src/components', 'src/pages', 'src/constants'].flatMap((folder) => (
      readdirSync(folder, { recursive: true }).filter((file) => /\.jsx?$/.test(file) && !file.includes('.test.')).map((file) => `${folder}/${file}`)
    ))
    // Hebrew text on the same line as one of these words would be visible to the user.
    const jargon = /[֐-׿].*\b(SSE|Snapshot|EventSource|HTTP|409|429|API)\b|\b(SSE|Snapshot|EventSource|HTTP|409|429|API)\b.*[֐-׿]/
    for (const file of ui) {
      for (const line of readFileSync(file, 'utf8').split('\n')) expect(line, file).not.toMatch(jargon)
    }
  })

  it('VFE-21 adds no chart or mobile library, and documents the stage for mobile', () => {
    const { dependencies, devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'))
    const names = Object.keys({ ...dependencies, ...devDependencies }).join(' ')
    expect(names).not.toMatch(/react-native|expo|chart|recharts|d3|victory|nivo|visx|eventsource/i)
    const mobile = readFileSync('docs/mobile-readiness.md', 'utf8')
    for (const word of ['Stage 3', 'EventSource', 'AppState', 'Reanimated', 'double tap']) expect(mobile).toContain(word)
  })
})
