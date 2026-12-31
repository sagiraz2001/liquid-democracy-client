import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toDateTimeInput } from '../../utils/dateFormat.js'
import { syncServerClock } from '../../utils/serverClock.js'
import { USER, bodyOf, callsTo, fail, listReply, makeProposal, mockServer, ok, renderApp, reply } from '../helpers.jsx'

const HOUR = 3600000
const DAY = 24 * HOUR
const PROPOSALS = [
  makeProposal({ id: 1, title: 'מנוחה בין טיסות', closesIn: 2 * HOUR }),
  makeProposal({ id: 2, title: 'סידור עבודה חדש', topic: 'TECHNOLOGY', closesIn: 3 * DAY, isMine: true, createdByDepartment: null }),
  makeProposal({ id: 3, title: 'יום כיף בקיץ', topic: 'WELFARE', opensIn: DAY, closesIn: 9 * DAY }),
  makeProposal({ id: 4, title: 'הסעות מהרכבת', topic: 'GENERAL', opensIn: -9 * DAY, closesIn: -DAY }),
]
const one = (proposal) => ok({ proposal, serverTime: new Date().toISOString() })
const location = () => screen.getByTestId('location').textContent

/** A logged-in user, with `overrides` for /proposals and its children. */
function serve(overrides = {}) {
  return mockServer({
    '/auth/me': () => ok({ user: USER }),
    '/proposals': (options, url) => listReply(PROPOSALS, url),
    ...overrides,
  })
}

beforeEach(() => syncServerClock(new Date().toISOString()))
afterEach(() => vi.useRealTimers())

describe('dashboard', () => {
  it('shows every proposal under its status, in the order of the server, with a small team strip', async () => {
    const server = serve()
    renderApp('/')
    await screen.findByText('מנוחה בין טיסות')
    expect(screen.getAllByRole('heading', { level: 3 }).map((title) => title.textContent)).toEqual(PROPOSALS.map(({ title }) => title))
    expect(screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)).toEqual(['פתוחות', 'מתוכננות', 'סגורות'])
    expect(screen.getByRole('button', { name: 'הכול 4' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('ההצעה שלי')).toBeInTheDocument()
    expect(await screen.findByText('sagi_noa_team')).toBeInTheDocument()
    const [url, options] = callsTo(server, '/proposals')[0]
    expect(url).toBe('http://localhost:8080/proposals') // No empty parameters: the server rejects them.
    expect(options.credentials).toBe('include')
  })

  it('filters by the bar, by the buttons and by topic, and keeps the filters in the address', async () => {
    const server = serve()
    const { user } = renderApp('/')
    const bar = await screen.findByRole('group', { name: 'התפלגות הצעות' })
    const openSegment = within(bar).getByRole('button', { name: 'פתוחות: 2 מתוך 4 (50%)' })

    await user.click(openSegment)
    await waitFor(() => expect(screen.queryByText('יום כיף בקיץ')).not.toBeInTheDocument())
    expect(location()).toBe('/?status=OPEN')

    await user.click(screen.getByRole('button', { name: /^נושא/ }))
    await user.click(await screen.findByRole('option', { name: 'טכנולוגיה ומערכות' }))
    await waitFor(() => expect(screen.queryByText('מנוחה בין טיסות')).not.toBeInTheDocument())
    expect(location()).toBe('/?status=OPEN&topic=TECHNOLOGY')
    expect(screen.getByRole('button', { name: 'סגורות 1' })).toBeInTheDocument() // The counts ignore the filters.

    await user.click(openSegment) // A second click shows every status again.
    expect(location()).toBe('/?topic=TECHNOLOGY')
    await user.click(screen.getByRole('button', { name: 'סגורות 1' }))
    await user.click(await screen.findByRole('button', { name: 'איפוס סינון' }))
    expect(await screen.findByText('יום כיף בקיץ')).toBeInTheDocument()
    expect(location()).toBe('/')
    const queries = callsTo(server, '/proposals').map(([url]) => new URL(url).search)
    expect(queries).toEqual(['', '?status=OPEN', '?status=OPEN&topic=TECHNOLOGY', '?topic=TECHNOLOGY', '?status=CLOSED&topic=TECHNOLOGY', ''])
  })

  it('reads the filters from the address, and keeps them on the way back from a proposal', async () => {
    serve({ '/proposals/2': () => one(PROPOSALS[1]) })
    const { user } = renderApp('/?status=OPEN&topic=TECHNOLOGY')
    await user.click(await screen.findByRole('link', { name: 'סידור עבודה חדש' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'סידור עבודה חדש' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'חזרה להצעות' }))
    expect(location()).toBe('/?status=OPEN&topic=TECHNOLOGY')
  })

  it.each(['?status=', '?status=open', '?status=FOO&topic=BAR', '?topic=__proto__', "?topic=' OR 1=1--"])(
    'treats the unknown filter %s as no filter', async (query) => {
      const server = serve()
      renderApp(`/${query}`)
      await screen.findByText('מנוחה בין טיסות')
      expect(callsTo(server, '/proposals').map(([url]) => new URL(url).search)).toEqual([''])
    },
  )

  it('ignores a slow answer that belongs to an older filter', async () => {
    const answers = {}
    serve({
      '/proposals': (options, url) => new Promise((resolve) => {
        answers[new URL(url).search] = () => resolve(listReply(PROPOSALS, url))
      }),
    })
    const { user } = renderApp('/')
    await waitFor(() => expect(answers['']).toBeDefined())
    await act(async () => answers['']())
    await user.click(screen.getByRole('button', { name: 'פתוחות 2' }))
    await user.click(screen.getByRole('button', { name: 'סגורות 1' }))
    await act(async () => answers['?status=CLOSED']())
    await act(async () => answers['?status=OPEN']())
    expect(screen.getByText('הסעות מהרכבת')).toBeInTheDocument()
    expect(screen.queryByText('מנוחה בין טיסות')).not.toBeInTheDocument()
  })

  it('has a loading state, an error with a retry, and an empty state', async () => {
    let answer = () => fail(500, 10)
    serve({ '/proposals': () => answer() })
    const { user } = renderApp('/')
    expect(await screen.findByText('טוענים את ההצעות…')).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('ההצעות לא נטענו. שגיאת שרת בלתי צפויה')
    answer = () => listReply([])
    await user.click(screen.getByRole('button', { name: 'נסו שוב' }))
    expect(await screen.findByText('עדיין אין הצעות')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([{}, { proposals: [] }, { counts: {} }, { proposals: null, counts: null }])('survives the incomplete answer %j', async (payload) => {
    serve({ '/proposals': () => ok(payload) })
    renderApp('/')
    expect(await screen.findByRole('alert')).toHaveTextContent('ההצעות לא נטענו')
  })

  it('shows user text as text', async () => {
    const attack = '<img src=x onerror="window.hacked=1">'
    serve({ '/proposals': () => listReply([makeProposal({ title: attack, description: attack, createdByName: attack })]) })
    renderApp('/')
    expect(await screen.findAllByText(attack)).toHaveLength(3)
    expect(document.querySelector('main img[src="x"]')).toBeNull()
    expect(window.hacked).toBeUndefined()
  })
})

describe('live updates', () => {
  const tick = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

  it('asks the server when a proposal closes, and never decides by itself', async () => {
    vi.useFakeTimers()
    let proposal = makeProposal({ closesIn: 10000 })
    const server = serve({ '/proposals/1': () => one(proposal) })
    renderApp('/proposals/1')
    await tick(100)
    expect(screen.getByRole('timer')).toHaveTextContent(/^00:00:(09|10)$/)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '99')
    const requests = () => callsTo(server, '/proposals/1').length
    expect(requests()).toBe(1)
    proposal = { ...proposal, status: 'CLOSED' }
    await tick(8000)
    expect(requests()).toBe(1)
    await tick(3000)
    expect(requests()).toBe(2)
    expect(screen.getByText('סגורה')).toBeInTheDocument()
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
  })

  it('refreshes once a minute, without flooding when a proposal closes in a month', async () => {
    vi.useFakeTimers()
    const server = serve({ '/proposals': () => listReply([makeProposal({ closesIn: 40 * DAY })]) })
    renderApp('/')
    await tick(1000)
    for (let minute = 0; minute < 5; minute++) await tick(60000)
    expect(callsTo(server, '/proposals')).toHaveLength(6)
  })

  it('waits while the tab is hidden, and refreshes once when it is shown', async () => {
    vi.useFakeTimers()
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    const server = serve()
    renderApp('/')
    await tick(100)
    visibility.mockReturnValue('hidden')
    await tick(10 * 60000)
    expect(callsTo(server, '/proposals')).toHaveLength(1)
    visibility.mockReturnValue('visible')
    for (let i = 0; i < 20; i++) fireEvent(document, new Event('visibilitychange'))
    await tick(100)
    expect(callsTo(server, '/proposals')).toHaveLength(2)
    visibility.mockRestore()
  })

  it('keeps the list when a quiet refresh fails, and says so', async () => {
    vi.useFakeTimers()
    let isDown = false
    serve({ '/proposals': (options, url) => (isDown ? Promise.reject(new TypeError()) : listReply(PROPOSALS, url)) })
    renderApp('/')
    await tick(100)
    isDown = true
    await tick(60000)
    expect(screen.getByRole('alert')).toHaveTextContent('הרשימה לא התעדכנה.')
    expect(screen.getByText('מנוחה בין טיסות')).toBeInTheDocument()
    isDown = false
    await tick(60000)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('counts down by the server clock when the device clock is an hour behind', async () => {
    vi.useFakeTimers()
    const serverNow = Date.now() + HOUR
    const proposal = makeProposal({ closesIn: HOUR + 30 * 60000 })
    serve({ '/proposals/1': () => ok({ proposal, serverTime: new Date(serverNow).toISOString() }) })
    renderApp('/proposals/1')
    await tick(100)
    expect(screen.getByRole('timer')).toHaveTextContent(/^00:(30:00|29:59)$/)
  })
})

describe('proposal page', () => {
  it.each([
    [PROPOSALS[0], 'פתוחה'],
    [PROPOSALS[2], 'מתוכננת'],
    [PROPOSALS[3], 'סגורה'],
  ])('shows the timeline of $title', async (proposal, status) => {
    serve({ [`/proposals/${proposal.id}`]: () => one(proposal) })
    renderApp(`/proposals/${proposal.id}`)
    expect(await screen.findByRole('heading', { level: 1, name: proposal.title })).toBeInTheDocument()
    expect(screen.getByText(status)).toBeInTheDocument()
    const items = within(document.querySelector('main ol')).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('p').textContent)).toEqual(['פורסמה', 'פתיחת הצבעה', 'סיום הצבעה'])
    expect(screen.queryAllByRole('progressbar')).toHaveLength(proposal.status === 'OPEN' ? 1 : 0)
    // Nobody can change a published proposal. The only actions are voting, and the "?" explanations.
    const buttons = within(screen.getByRole('main')).queryAllByRole('button').filter((button) => !button.ariaLabel?.startsWith('הסבר'))
    expect(buttons.map((button) => button.textContent)).toEqual(proposal.status === 'OPEN' ? ['בעד', 'נגד'] : [])
  })

  it('keeps line breaks and works without a department', async () => {
    serve({ '/proposals/2': () => one({ ...PROPOSALS[1], description: 'שורה א\nשורה ב' }) })
    renderApp('/proposals/2')
    const text = await screen.findByText(/שורה א/)
    expect(text.textContent).toBe('שורה א\nשורה ב')
    expect(text).toHaveClass('whitespace-pre-line')
    expect(document.body).not.toHaveTextContent('null')
  })

  it.each([
    ['999', () => fail(404, 9)],
    ['abc', () => reply(400, { success: false, errorCode: 3, message: 'מזהה ההצעה אינו תקין.' })],
  ])('shows "not found" for /proposals/%s', async (id, answer) => {
    serve({ [`/proposals/${id}`]: answer })
    const { user } = renderApp(`/proposals/${id}`)
    expect(await screen.findByRole('heading', { name: 'ההצעה לא נמצאה' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'לכל ההצעות' }))
    expect(await screen.findByText('מנוחה בין טיסות')).toBeInTheDocument()
  })

  it('offers a retry when the server fails', async () => {
    let answer = () => fail(500, 1)
    serve({ '/proposals/1': () => answer() })
    const { user } = renderApp('/proposals/1')
    expect(await screen.findByRole('alert')).toHaveTextContent('ההצעה לא נטענה.')
    answer = () => one(PROPOSALS[0])
    await user.click(screen.getByRole('button', { name: 'נסו שוב' }))
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('מנוחה בין טיסות')
  })
})

describe('access', () => {
  it.each(['/proposals/new', '/proposals/5', '/?status=OPEN'])('sends a guest from %s to login, and then to the dashboard', async (path) => {
    const server = mockServer({ '/proposals/5': () => one({ ...PROPOSALS[0], id: 5 }) })
    const { user } = renderApp(path)
    await screen.findByRole('heading', { name: 'כניסה למערכת' })
    expect(server.mock.calls.filter(([url]) => url.includes('/proposals'))).toEqual([])
    await user.type(screen.getByLabelText('אימייל'), USER.email)
    await user.type(screen.getByLabelText('סיסמה'), 'AirFlow@2026')
    await user.click(screen.getByRole('button', { name: 'התחברות' }))
    await waitFor(() => expect(location()).toBe('/'))
  })

  it('goes to login when the session ends while reading', async () => {
    serve({ '/proposals': () => fail(401, 8) })
    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'כניסה למערכת' })).toBeInTheDocument()
  })
})

describe('new proposal', () => {
  const next = () => screen.getByRole('button', { name: 'המשך לאישור הפרסום' })
  const confirm = () => screen.getByRole('button', { name: 'פרסום ההצעה' })
  const posts = (server) => callsTo(server, '/proposals').filter(([, options]) => options.method === 'POST')

  /** Opens the form with POST answered by `publish`, and fills the three texts. */
  async function openForm({ publish = () => reply(201, { success: true, errorCode: null, proposal: PROPOSALS[0] }), isFilled = true } = {}) {
    const server = serve({
      '/proposals': (options, url) => (options.method === 'POST' ? publish() : listReply(PROPOSALS, url)),
      '/proposals/1': () => one(PROPOSALS[0]),
    })
    const { user } = renderApp('/proposals/new')
    await screen.findByRole('heading', { name: 'הצעה חדשה' })
    if (isFilled) {
      await user.type(screen.getByLabelText(/^כותרת/), '  מנוחה בין טיסות ')
      await user.type(screen.getByLabelText(/^תיאור/), 'שורה ראשונה{Enter}שורה שנייה')
      await user.click(screen.getByRole('button', { name: /^נושא/ }))
      await user.click(await screen.findByRole('option', { name: 'בטיחות ונהלים' }))
    }
    return { server, user }
  }

  it('sends nothing for an empty form, marks the fields and focuses the first', async () => {
    const { server, user } = await openForm({ isFilled: false })
    await user.click(next())
    const title = screen.getByLabelText(/^כותרת/)
    expect(title).toHaveFocus()
    expect(title).toHaveAccessibleDescription('נא לכתוב כותרת.')
    expect(screen.getByLabelText(/^תיאור/)).toHaveAccessibleDescription('נא לתאר את ההצעה.')
    expect(screen.getByRole('button', { name: /^נושא/ })).toHaveAccessibleDescription('נא לבחור נושא.')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(posts(server)).toEqual([])
  })

  it('publishes only after the confirmation, once, with exactly the fields of the contract', async () => {
    let finish
    const { server, user } = await openForm({ publish: () => new Promise((resolve) => { finish = resolve }) })
    await user.click(screen.getByRole('radio', { name: '24 שעות' }))
    await user.click(next())
    const dialog = await screen.findByRole('dialog', { name: 'לפרסם את ההצעה?' })
    expect(dialog).toHaveTextContent('אחרי הפרסום אי אפשר לערוך, למחוק')
    expect(dialog).toHaveTextContent('מיד עם הפרסום')
    expect(posts(server)).toEqual([])

    const button = confirm()
    for (let i = 0; i < 10; i++) fireEvent.click(button)
    await user.keyboard('{Escape}') // The dialog stays until the server answers.
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(posts(server)).toHaveLength(1)
    const body = bodyOf(posts(server)[0])
    expect(body).toEqual({
      title: 'מנוחה בין טיסות', description: 'שורה ראשונה\nשורה שנייה', topic: 'SAFETY',
      openNow: true, opensAt: null, closesAt: expect.stringMatching(/Z$/),
    })
    expect(Math.abs(Date.parse(body.closesAt) - Date.now() - DAY)).toBeLessThan(15000)

    await act(async () => finish(reply(201, { success: true, errorCode: null, proposal: PROPOSALS[0] })))
    expect(await screen.findByText('ההצעה פורסמה.')).toBeInTheDocument()
    await waitFor(() => expect(location()).toBe('/proposals/1'))
  })

  it('schedules with exact times, and "another time" starts from the quick choice', async () => {
    const { server, user } = await openForm()
    await user.click(screen.getByRole('radio', { name: 'במועד אחר' }))
    await user.click(next())
    const opensAt = screen.getByLabelText('תאריך ושעת פתיחה')
    expect(opensAt).toHaveFocus()
    expect(opensAt).toHaveAccessibleDescription('נא לבחור תאריך ושעה לפתיחה.')
    const opening = toDateTimeInput(Date.now() + DAY)
    fireEvent.change(opensAt, { target: { value: opening } })

    await user.click(screen.getByRole('radio', { name: 'מועד אחר' }))
    const closesAt = screen.getByLabelText('תאריך ושעת סגירה')
    expect(closesAt).toHaveValue(toDateTimeInput(new Date(opening).getTime() + 7 * DAY))
    fireEvent.change(closesAt, { target: { value: opening } })
    await user.click(next())
    expect(closesAt).toHaveAccessibleDescription('הסגירה צריכה להיות לפחות דקה אחרי הפתיחה.')

    const closing = toDateTimeInput(Date.now() + 2 * DAY)
    fireEvent.change(closesAt, { target: { value: closing } })
    await user.click(next())
    await user.click(await screen.findByRole('button', { name: 'פרסום ההצעה' }))
    await waitFor(() => expect(posts(server)).toHaveLength(1))
    expect(bodyOf(posts(server)[0])).toMatchObject({
      openNow: false, opensAt: new Date(opening).toISOString(), closesAt: new Date(closing).toISOString(),
    })
  })

  it.each([
    ['429', () => fail(429, 7), 'פורסמו כמה הצעות בזמן קצר. נא להמתין דקה ולפרסם שוב.'],
    ['429 without JSON', () => new Response('Too many', { status: 429 }), 'פורסמו כמה הצעות בזמן קצר'],
    ['400 with a message', () => reply(400, { success: false, errorCode: 3, message: 'מועד הפתיחה כבר עבר.' }), 'מועד הפתיחה כבר עבר.'],
    ['405', () => fail(405, 3), 'השרת לא קיבל את הבקשה'],
    ['500', () => fail(500, 10), 'שגיאת שרת בלתי צפויה'],
    ['201 without a proposal', () => reply(201, { success: true, errorCode: null }), 'שגיאת שרת בלתי צפויה'],
  ])('shows a clear message for %s, keeps the text and allows a retry', async (name, answer, message) => {
    let publish = answer
    const { server, user } = await openForm({ publish: () => publish() })
    await user.click(next())
    await user.click(await screen.findByRole('button', { name: 'פרסום ההצעה' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    await user.click(screen.getByRole('button', { name: 'חזרה לעריכה' }))
    expect(screen.getByLabelText(/^כותרת/)).toHaveValue('  מנוחה בין טיסות ')
    publish = () => reply(201, { success: true, errorCode: null, proposal: PROPOSALS[0] })
    await user.click(next())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'פרסום ההצעה' }))
    await waitFor(() => expect(location()).toBe('/proposals/1'))
    expect(posts(server)).toHaveLength(2)
  })

  it('warns about a possible duplicate when no answer arrives', async () => {
    const { user } = await openForm({ publish: () => Promise.reject(new TypeError('Failed to fetch')) })
    await user.click(next())
    await user.click(await screen.findByRole('button', { name: 'פרסום ההצעה' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('ייתכן שההצעה כבר פורסמה')
    expect(screen.getByRole('link', { name: /בדיקה ברשימת ההצעות/ })).toHaveAttribute('target', '_blank')
  })

  it('goes to the clean login page when the session ended', async () => {
    const { user } = await openForm({ publish: () => fail(401, 8) })
    await user.click(next())
    await user.click(await screen.findByRole('button', { name: 'פרסום ההצעה' }))
    expect(await screen.findByRole('heading', { name: 'כניסה למערכת' })).toBeInTheDocument()
    expect(location()).toBe('/login')
  })

  it('explains the fields on a tap', async () => {
    const { user } = await openForm({ isFilled: false })
    await user.click(screen.getByRole('button', { name: 'הסבר: פתיחה' }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('עד מועד הפתיחה ההצעה מוצגת לכל העובדים כמתוכננת.')
  })
})

describe('author line, bar label and card arrow', () => {
  const authorLine = () => screen.getByText(/^הוצעה על ידי:/)

  it.each([
    ['English name, Hebrew department', 'Dana Levi', 'תחזוקה', 'הוצעה על ידי: Dana Levi · תחזוקה'],
    ['no department', 'Dana Levi', null, 'הוצעה על ידי: Dana Levi'],
    ['empty department', 'נועה כהן', '', 'הוצעה על ידי: נועה כהן'],
  ])('shows the author the same way on the card and on the page: %s', async (name, createdByName, createdByDepartment, line) => {
    const proposal = { ...PROPOSALS[0], id: 5, createdByName, createdByDepartment }
    serve({ '/proposals': () => listReply([proposal]), '/proposals/5': () => one(proposal) })
    const { user } = renderApp('/')
    const link = await screen.findByRole('link', { name: proposal.title })
    expect(authorLine().textContent).toBe(line)
    expect(screen.getByText(createdByName).tagName).toBe('BDI')
    await user.click(link)
    await screen.findByRole('heading', { level: 1, name: proposal.title })
    expect(authorLine().textContent).toBe(line)
    expect(screen.getByText(createdByName).tagName).toBe('BDI')
  })

  it('labels the bar, and marks every card with a decorative arrow that never blocks the click', async () => {
    serve()
    renderApp('/')
    expect(await screen.findByText('התפלגות הצעות')).toBeVisible()
    const cards = screen.getAllByRole('article')
    expect(cards.length).toBeGreaterThan(1)
    for (const card of cards) {
      const arrow = card.querySelector('svg.lucide-chevron-left')
      expect(arrow).toHaveAttribute('aria-hidden', 'true')
      expect(arrow).toHaveClass('pointer-events-none', 'motion-reduce:transition-none')
      expect(within(card).getAllByRole('link')).toHaveLength(1)
    }
  })
})
