// The Stage 2 client test plan. Every name starts with its case ID (PFE-01 to PFE-20).
// Layout cases (parts of PFE-16, 18 and 19) need a real browser: jsdom has no layout.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App.jsx'
import { toDateTimeInput } from '../../utils/dateFormat.js'
import { syncServerClock } from '../../utils/serverClock.js'
import {
  USER, bodyOf, callsTo, fail, listReply, makeProposal, mockServer, ok, renderApp, reply, visitedPaths,
} from '../helpers.jsx'

const MINUTE = 60000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const ATTACKS = ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>']
const PROPOSALS = [
  makeProposal({ id: 7, title: 'הצעה שבע', closesIn: 9 * DAY }),
  makeProposal({ id: 3, title: 'הצעה שלוש', topic: 'GENERAL', closesIn: 2 * HOUR }),
  makeProposal({ id: 9, title: 'הצעה תשע', topic: 'WELFARE', closesIn: 5 * DAY }),
  makeProposal({ id: 4, title: 'הצעה ארבע', opensIn: DAY, closesIn: 9 * DAY }),
  makeProposal({ id: 8, title: 'הצעה שמונה', opensIn: -9 * DAY, closesIn: -DAY }),
]
const one = (proposal, serverTime = Date.now()) => ok({ proposal, serverTime: new Date(serverTime).toISOString() })
const created = (proposal = PROPOSALS[0]) => reply(201, { success: true, errorCode: null, proposal })
const queries = (server) => callsTo(server, '/proposals').map(([url]) => new URL(url).search)
const posts = (server) => callsTo(server, '/proposals').filter(([, options]) => options.method === 'POST')
const location = () => screen.getByTestId('location').textContent
const tick = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const titles = () => screen.getAllByRole('heading', { level: 3 }).map((title) => title.textContent)

function serve(overrides = {}) {
  return mockServer({
    '/auth/me': () => ok({ user: USER }),
    '/proposals': (options, url) => listReply(PROPOSALS, url),
    '/proposals/7': () => one(PROPOSALS[0]),
    ...overrides,
  })
}

let consoleError
beforeEach(() => {
  syncServerClock(new Date().toISOString())
  consoleError = vi.spyOn(console, 'error')
  vi.stubGlobal('alert', vi.fn())
})
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled()
  expect(alert).not.toHaveBeenCalled()
  expect(localStorage).toHaveLength(0)
  expect(sessionStorage).toHaveLength(0)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('A. Dashboard', () => {
  it('PFE-01 keeps the server order, shows the real counts and the team', async () => {
    serve()
    renderApp('/')
    await screen.findByText('הצעה שבע')
    expect(titles()).toEqual(PROPOSALS.map(({ title }) => title)) // Not sorted by ID or by time
    for (const name of ['הכול 5', 'פתוחות 3', 'מתוכננות 1', 'סגורות 1']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
    await screen.findByText('sagi_noa_team')
    const team = screen.getByRole('region', { name: 'צוות הפיתוח' })
    expect([...team.children].map((part) => part.textContent)).toEqual(['שם קבוצה: sagi_noa_team', 'חברי הצוות: Sagi Raz, Noa Attali'])
  })

  it('PFE-02 sends only chosen filters, and they survive a reload and the browser Back button', async () => {
    const server = serve()
    window.history.replaceState(null, '', '/')
    const open = () => render(<BrowserRouter><App /></BrowserRouter>)
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('button', { name: 'פתוחות 3' }))
    await user.click(screen.getByRole('button', { name: /^נושא/ }))
    await user.click(await screen.findByRole('option', { name: 'בטיחות ונהלים' }))
    await waitFor(() => expect(titles()).toEqual(['הצעה שבע']))
    expect(window.location.search).toBe('?status=OPEN&topic=SAFETY')
    expect(queries(server)).toEqual(['', '?status=OPEN', '?status=OPEN&topic=SAFETY'])

    cleanup() // A reload: everything but the address is gone.
    open()
    await waitFor(() => expect(titles()).toEqual(['הצעה שבע']))
    expect(screen.getByRole('button', { name: 'פתוחות 3' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('link', { name: 'הצעה שבע' }))
    await screen.findByRole('heading', { level: 1, name: 'הצעה שבע' })
    act(() => window.history.back())
    await waitFor(() => expect(titles()).toEqual(['הצעה שבע']))
    expect(window.location.search).toBe('?status=OPEN&topic=SAFETY')
    expect(queries(server).filter((query) => /=(&|$)/.test(query))).toEqual([])
    window.history.replaceState(null, '', '/')
  })

  it.each([
    ['/?status=HACK&topic=123', ''],
    ['/?status=', ''],
    ['/?topic=general', ''],
    ['/?status=OPEN&topic=general', '?status=OPEN'],
    ['/?status=OPEN&status=CLOSED', '?status=OPEN'],
    ['/?status=<script>alert(1)</script>', ''],
  ])('PFE-03 ignores broken filters in %s and keeps working', async (path, sent) => {
    const server = serve()
    const { user } = renderApp(path)
    await screen.findByText('הצעה שבע')
    expect(queries(server)).toEqual([sent])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'סגורות 1' }))
    await waitFor(() => expect(titles()).toEqual(['הצעה שמונה']))
    expect(location()).toBe('/?status=CLOSED') // The broken values are gone from the address too.
  })

  it('PFE-04 shows counts and percentages on hover, and filters by a click', async () => {
    serve()
    const { user } = renderApp('/')
    const bar = await screen.findByRole('group', { name: 'התפלגות הצעות' })
    const segments = within(bar).getAllByRole('button')
    expect(segments.map((segment) => segment.getAttribute('aria-label'))).toEqual([
      'פתוחות: 3 מתוך 5 (60%)', 'מתוכננות: 1 מתוך 5 (20%)', 'סגורות: 1 מתוך 5 (20%)',
    ])
    await user.hover(segments[0])
    expect(await screen.findByRole('tooltip')).toHaveTextContent('פתוחות: 3 מתוך 5 (60%)')
    await user.click(segments[1])
    await waitFor(() => expect(titles()).toEqual(['הצעה ארבע']))
    expect(location()).toBe('/?status=SCHEDULED')
  })

  it('PFE-04 stays clean with no proposals at all', async () => {
    serve({ '/proposals': () => listReply([]) })
    renderApp('/')
    const bar = await screen.findByRole('group', { name: 'התפלגות הצעות' })
    expect(within(bar).queryAllByRole('button')).toEqual([])
    expect(screen.getByRole('button', { name: 'הכול 0' })).toBeInTheDocument()
    expect(document.body.innerHTML).not.toMatch(/NaN|Infinity|undefined/)
  })

  it('PFE-05 has a skeleton, then an invitation to publish when there are no proposals', async () => {
    let answer
    const list = new Promise((resolve) => { answer = resolve })
    serve({ '/proposals': () => list })
    const { user } = renderApp('/')
    expect(await screen.findByText('טוענים את ההצעות…')).toBeInTheDocument()
    await act(async () => answer(listReply([])))
    const empty = (await screen.findByText('עדיין אין הצעות')).parentElement
    expect(screen.queryByText('טוענים את ההצעות…')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'איפוס סינון' })).not.toBeInTheDocument()
    await user.click(within(empty).getByRole('link', { name: 'הצעה חדשה' }))
    expect(location()).toBe('/proposals/new')
  })

  it('PFE-05 resets the filters in one click when nothing matches', async () => {
    serve()
    const { user } = renderApp('/?status=CLOSED&topic=TECHNOLOGY')
    expect(await screen.findByText('אין הצעות שמתאימות לסינון')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'איפוס סינון' }))
    expect(await screen.findByText('הצעה שבע')).toBeInTheDocument()
    expect(location()).toBe('/')
  })

  it.each([
    ['500', () => fail(500, 10)],
    ['no connection', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['HTML instead of JSON', () => new Response('<html>', { status: 200 })],
  ])('PFE-05 shows a Hebrew error with a working retry: %s', async (name, broken) => {
    let answer = broken
    serve({ '/proposals': (options, url) => answer(options, url) })
    const { user } = renderApp('/')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('ההצעות לא נטענו.')
    expect(alert.textContent).not.toMatch(/[a-z]/i)
    answer = (options, url) => listReply(PROPOSALS, url)
    await user.click(screen.getByRole('button', { name: 'נסו שוב' }))
    expect(await screen.findByText('הצעה שבע')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

const next = () => screen.getByRole('button', { name: 'המשך לאישור הפרסום' })
const titleField = () => screen.getByLabelText(/^כותרת/)
const descriptionField = () => screen.getByLabelText(/^תיאור/)
const topicField = () => screen.getByRole('button', { name: /^נושא/ })
const type = (field, value) => fireEvent.change(field, { target: { value } })

async function openForm({ publish = () => created(), title = 'כותרת תקינה', description = 'תיאור תקין וארוך', topic = 'בטיחות ונהלים' } = {}) {
  const server = serve({ '/proposals': (options, url) => (options.method === 'POST' ? publish() : listReply(PROPOSALS, url)) })
  const { user } = renderApp('/proposals/new')
  await screen.findByRole('heading', { name: 'הצעה חדשה' })
  type(titleField(), title)
  type(descriptionField(), description)
  if (topic) {
    await user.click(topicField())
    await user.click(await screen.findByRole('option', { name: topic }))
  }
  return { server, user }
}

/** Goes on to the confirmation and presses "publish". */
async function publishForm(user) {
  await user.click(next())
  await user.click(await screen.findByRole('button', { name: 'פרסום ההצעה' }))
}

describe('B. New proposal', () => {
  it.each([
    ['title of 4', { title: 'אבגד' }, titleField],
    ['title of 121', { title: 'א'.repeat(121) }, titleField],
    ['title of spaces', { title: '      ' }, titleField],
    ['title of \\u200B', { title: '\u200B'.repeat(8) }, titleField],
    ['title of 4 with \\u202E', { title: 'אב\u202Eגד\u202E' }, titleField],
    ['description of 9', { description: 'א'.repeat(9) }, descriptionField],
    ['description of 2001', { description: 'א'.repeat(2001) }, descriptionField],
    ['description of spaces and lines', { description: ' \n '.repeat(8) }, descriptionField],
    ['description of \\u200B', { description: '\u200B'.repeat(20) }, descriptionField],
    ['missing topic', { topic: '' }, topicField],
  ])('PFE-06 blocks a %s', async (name, values, field) => {
    const { server, user } = await openForm(values)
    await user.click(next())
    expect(field()).toHaveFocus()
    expect(field()).toHaveAttribute('aria-invalid', 'true')
    expect(field()).toHaveAccessibleDescription(/[א-ת]/)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(posts(server)).toEqual([])
  })

  it.each([
    ['title of 5', { title: 'אבגדה' }], ['title of 120', { title: 'א'.repeat(120) }],
    ['description of 10', { description: 'א'.repeat(10) }], ['description of 2000', { description: 'א'.repeat(2000) }],
  ])('PFE-06 accepts a %s', async (name, values) => {
    const { server, user } = await openForm(values)
    await publishForm(user)
    await waitFor(() => expect(posts(server)).toHaveLength(1))
    expect(bodyOf(posts(server)[0])).toMatchObject(values)
  })

  it('PFE-07 offers four quick durations and a free choice', async () => {
    await openForm()
    const group = screen.getByRole('group', { name: 'סגירה' })
    expect(within(group).getAllByRole('radio').map((radio) => radio.parentElement.textContent)).toEqual([
      'עוד שעה', '24 שעות', '3 ימים', 'שבוע', 'מועד אחר',
    ])
  })

  it.each([
    ['עוד שעה', HOUR], ['24 שעות', DAY], ['3 ימים', 3 * DAY], ['שבוע', 7 * DAY],
  ])('PFE-07 "%s" is measured from the opening, now and scheduled', async (label, length) => {
    const { server, user } = await openForm({ publish: () => fail(500, 10) })
    await user.click(screen.getByRole('radio', { name: label }))
    await publishForm(user)
    await screen.findByRole('alert')
    const immediate = bodyOf(posts(server)[0])
    expect(immediate).toMatchObject({ openNow: true, opensAt: null })
    expect(Math.abs(Date.parse(immediate.closesAt) - Date.now() - length)).toBeLessThan(15000)

    await user.click(screen.getByRole('button', { name: 'חזרה לעריכה' }))
    await user.click(screen.getByRole('radio', { name: 'במועד אחר' }))
    type(screen.getByLabelText('תאריך ושעת פתיחה'), toDateTimeInput(Date.now() + 2 * DAY))
    await publishForm(user)
    await waitFor(() => expect(posts(server)).toHaveLength(2))
    const scheduled = bodyOf(posts(server)[1])
    expect(scheduled.openNow).toBe(false)
    expect(Date.parse(scheduled.closesAt) - Date.parse(scheduled.opensAt)).toBe(length)
  })

  it.each([
    ['opening in the past', -HOUR, 2 * HOUR, 'תאריך ושעת פתיחה', 'מועד הפתיחה כבר עבר.'],
    ['closing before the opening', 2 * HOUR, HOUR, 'תאריך ושעת סגירה', 'הסגירה צריכה להיות לפחות דקה אחרי הפתיחה.'],
    ['closing at the opening', HOUR, HOUR, 'תאריך ושעת סגירה', 'הסגירה צריכה להיות לפחות דקה אחרי הפתיחה.'],
    ['more than 365 days', HOUR, 365 * DAY + 2 * HOUR, 'תאריך ושעת סגירה', 'הצעה יכולה להיות פתוחה עד 365 ימים.'],
  ])('PFE-07 blocks %s', async (name, opensIn, closesIn, label, message) => {
    const { server, user } = await openForm()
    await user.click(screen.getByRole('radio', { name: 'במועד אחר' }))
    await user.click(screen.getByRole('radio', { name: 'מועד אחר' }))
    type(screen.getByLabelText('תאריך ושעת פתיחה'), toDateTimeInput(Date.now() + opensIn))
    type(screen.getByLabelText('תאריך ושעת סגירה'), toDateTimeInput(Date.now() + closesIn))
    await user.click(next())
    const field = screen.getByLabelText(label)
    expect(field).toHaveFocus()
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription(message)
    expect(posts(server)).toEqual([])
  })

  it('PFE-08 shows the summary and the lock notice, and keeps everything after going back', async () => {
    const { server, user } = await openForm({ title: ' כותרת תקינה ', description: 'שורה ראשונה\nשורה שנייה' })
    const opensAt = toDateTimeInput(Date.now() + DAY)
    const closesAt = toDateTimeInput(Date.now() + 3 * DAY)
    await user.click(screen.getByRole('radio', { name: 'במועד אחר' }))
    await user.click(screen.getByRole('radio', { name: 'מועד אחר' }))
    type(screen.getByLabelText('תאריך ושעת פתיחה'), opensAt)
    type(screen.getByLabelText('תאריך ושעת סגירה'), closesAt)

    const leave = [
      () => user.click(screen.getByRole('button', { name: 'חזרה לעריכה' })),
      () => user.click(screen.getByRole('button', { name: 'סגירה' })),
      () => user.keyboard('{Escape}'),
    ]
    for (const goBack of leave) {
      await user.click(next())
      const dialog = await screen.findByRole('dialog')
      for (const text of ['כותרת תקינה', 'שורה ראשונה', 'בטיחות ונהלים', 'אי אפשר לערוך, למחוק, לסגור מוקדם', opensAt.slice(11), closesAt.slice(11)]) {
        expect(dialog).toHaveTextContent(text)
      }
      await goBack()
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(titleField()).toHaveValue(' כותרת תקינה ')
      expect(descriptionField()).toHaveValue('שורה ראשונה\nשורה שנייה')
      expect(topicField()).toHaveTextContent('בטיחות ונהלים')
      expect(screen.getByLabelText('תאריך ושעת פתיחה')).toHaveValue(opensAt)
      expect(screen.getByLabelText('תאריך ושעת סגירה')).toHaveValue(closesAt)
    }
    expect(posts(server)).toEqual([])
    await publishForm(user)
    await waitFor(() => expect(posts(server)).toHaveLength(1))
    expect(Object.keys(bodyOf(posts(server)[0])).sort()).toEqual(['closesAt', 'description', 'openNow', 'opensAt', 'title', 'topic'])
  })

  it('PFE-09 sends one request for 10 clicks and 10 Enters, then opens the proposal', async () => {
    let finish
    const { server, user } = await openForm({ publish: () => new Promise((resolve) => { finish = resolve }) })
    await user.click(next())
    const button = await screen.findByRole('button', { name: 'פרסום ההצעה' })
    button.focus()
    for (let i = 0; i < 10; i++) {
      fireEvent.click(button)
      await user.keyboard('{Enter}')
    }
    expect(posts(server)).toHaveLength(1)
    await act(async () => finish(created()))
    await waitFor(() => expect(location()).toBe('/proposals/7'))
    expect(await screen.findByRole('heading', { level: 1, name: 'הצעה שבע' })).toBeInTheDocument()
    expect(posts(server)).toHaveLength(1)
  })

  it.each([
    ['a dropped connection', new TypeError('Failed to fetch')],
    ['a timeout', new DOMException('signal timed out', 'TimeoutError')],
  ])('PFE-09 warns that the proposal may exist after %s', async (name, error) => {
    const { server, user } = await openForm({ publish: () => Promise.reject(error) })
    await publishForm(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('ייתכן שההצעה כבר פורסמה. כדאי לבדוק ברשימה לפני ניסיון נוסף.')
    expect(posts(server)).toHaveLength(1) // Never sent again by itself.
  })

  it.each([
    ['400', () => reply(400, { success: false, errorCode: 3, message: 'הכותרת מכילה תווים שאינם מותרים.' }), 'הכותרת מכילה תווים שאינם מותרים.'],
    ['429', () => fail(429, 7), 'פורסמו כמה הצעות בזמן קצר. נא להמתין דקה ולפרסם שוב.'],
    ['500', () => fail(500, 10), 'שגיאת שרת בלתי צפויה, נא לנסות שוב.'],
  ])('PFE-10 explains a %s and keeps the input', async (name, publish, message) => {
    const { user } = await openForm({ publish })
    await publishForm(user)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(message)
    expect(alert).not.toHaveTextContent('כושלים') // The text of a failed login
    await user.click(screen.getByRole('button', { name: 'חזרה לעריכה' }))
    expect(titleField()).toHaveValue('כותרת תקינה')
    expect(descriptionField()).toHaveValue('תיאור תקין וארוך')
    expect(topicField()).toHaveTextContent('בטיחות ונהלים')
  })

  it('PFE-11 has one form hook, used by all three forms', () => {
    for (const page of ['LoginPage', 'RegisterPage', 'NewProposalPage']) {
      expect(readFileSync(`src/pages/${page}.jsx`, 'utf8')).toContain("from '../hooks/useForm.js'")
    }
    expect(readdirSync('src/hooks')).not.toContain('useAuthForm.js')
  })
})

describe('C. Proposal page', () => {
  it.each([
    [{ closesIn: HOUR }, 'פתוחה', 2],
    [{ opensIn: HOUR, closesIn: DAY }, 'מתוכננת', 1],
    [{ opensIn: -DAY, closesIn: -HOUR }, 'סגורה', 3],
  ])('PFE-12 shows the lifecycle for %j, with nothing to change even for its creator', async (times, status, doneSteps) => {
    const proposal = makeProposal({ id: 7, isMine: true, ...times })
    serve({ '/proposals/7': () => one(proposal) })
    renderApp('/proposals/7')
    expect(await screen.findByText(status)).toBeInTheDocument()
    expect(screen.getByText('ההצעה שלי')).toBeInTheDocument()
    const steps = [...document.querySelectorAll('main ol li')]
    expect(steps.map((step) => step.querySelector('p').textContent)).toEqual(['פורסמה', 'פתיחת הצבעה', 'סיום הצבעה'])
    expect(steps.map((step) => step.querySelector('time').dateTime)).toEqual([proposal.createdAt, proposal.opensAt, proposal.closesAt])
    steps.forEach((step) => expect(step.querySelector('time').textContent).toMatch(/^\d{1,2} ב[א-ת]+ \d{4} בשעה \d{2}:\d{2}$/))
    expect(document.querySelectorAll('main ol li svg')).toHaveLength(doneSteps)
    expect(screen.queryAllByRole('progressbar')).toHaveLength(status === 'פתוחה' ? 1 : 0)

    // Voting, or choosing a delegate, is the only thing to do here: no edit, delete or early close.
    const main = within(screen.getByRole('main'))
    const buttons = main.queryAllByRole('button').filter((button) => !button.ariaLabel?.startsWith('הסבר'))
    expect(buttons.map((button) => button.textContent)).toEqual(status === 'פתוחה' ? ['בעד', 'נגד'] : [])
    expect(main.getAllByRole('link').map((link) => link.textContent)).toEqual(['חזרה להצעות', ...(status === 'פתוחה' ? ['עמוד האצלת הקול'] : [])])
  })

  it.each([['ahead', 10 * MINUTE], ['behind', -10 * MINUTE]])('PFE-13 counts down correctly when the device clock is 10 minutes %s', async (name, error) => {
    vi.useFakeTimers()
    const serverNow = Date.now() - error
    const proposal = { ...makeProposal(), id: 7, closesAt: new Date(serverNow + HOUR).toISOString() }
    serve({ '/proposals/7': () => one(proposal, serverNow) })
    renderApp('/proposals/7')
    await tick(100)
    expect(screen.getByRole('timer')).toHaveTextContent(/^(01:00:00|00:59:59)$/)
    await tick(10000)
    expect(screen.getByRole('timer')).toHaveTextContent(/^00:59:(50|49)$/)
  })

  it.each([
    ['SCHEDULED', 'OPEN', 'פתוחה', { opensIn: 5000, closesIn: DAY }],
    ['OPEN', 'CLOSED', 'סגורה', { closesIn: 5000 }],
  ])('PFE-13 moves from %s to %s through the server, once', async (before, after, badge, times) => {
    vi.useFakeTimers()
    const proposal = makeProposal({ id: 7, ...times })
    const changesAt = Date.now() + 5000
    const server = serve({ '/proposals/7': () => one({ ...proposal, status: Date.now() >= changesAt ? after : before }) })
    renderApp('/proposals/7')
    await tick(100)
    expect(screen.queryByText(badge)).not.toBeInTheDocument()
    for (let second = 0; second < 8; second++) await tick(1000)
    expect(screen.getByText(badge)).toBeInTheDocument()
    for (let second = 0; second < 30; second++) await tick(1000)
    expect(callsTo(server, '/proposals/7')).toHaveLength(2)
  })

  it('PFE-13 does not loop when the server still reports the old status at zero', async () => {
    vi.useFakeTimers()
    const proposal = makeProposal({ id: 7, closesIn: 3000 })
    const server = serve({ '/proposals/7': () => one(proposal) })
    renderApp('/proposals/7')
    for (let second = 0; second < 120; second++) await tick(1000)
    expect(callsTo(server, '/proposals/7').length).toBeLessThanOrEqual(4)
    expect(screen.getByText('מתעדכן…')).toBeInTheDocument()
  })

  it.each(['/', '/proposals/7'])('PFE-14 pauses %s while hidden, and leaves no timer or listener behind', async (path) => {
    vi.useFakeTimers()
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    const started = vi.spyOn(globalThis, 'setInterval')
    const stopped = vi.spyOn(globalThis, 'clearInterval')
    const added = vi.spyOn(document, 'addEventListener')
    const removed = vi.spyOn(document, 'removeEventListener')
    const visibilityHandlers = (spy) => spy.mock.calls.filter(([type]) => type === 'visibilitychange').map(([, handler]) => handler)
    const server = serve()
    const requests = () => callsTo(server, path === '/' ? '/proposals' : path).length
    const { unmount } = renderApp(path)
    await tick(100)
    await tick(MINUTE)
    expect(requests()).toBe(2)

    visibility.mockReturnValue('hidden')
    for (let minute = 0; minute < 5; minute++) await tick(MINUTE)
    expect(requests()).toBe(2)
    visibility.mockReturnValue('visible')
    fireEvent(document, new Event('visibilitychange'))
    await tick(100)
    expect(requests()).toBe(3)
    await tick(MINUTE)
    expect(requests()).toBe(4)

    unmount()
    const intervals = started.mock.results.map(({ value }) => value)
    expect(intervals.length).toBeGreaterThan(0)
    intervals.forEach((id) => expect(stopped).toHaveBeenCalledWith(id))
    visibilityHandlers(added).forEach((handler) => expect(visibilityHandlers(removed)).toContain(handler))
    const total = server.mock.calls.length
    for (let minute = 0; minute < 5; minute++) await tick(MINUTE)
    fireEvent(document, new Event('visibilitychange'))
    await tick(100)
    expect(server.mock.calls).toHaveLength(total)
  })

  it.each([
    ['999999', () => fail(404, 9)],
    ['abc', () => reply(400, { success: false, errorCode: 3, message: 'מזהה ההצעה אינו תקין.' })],
    ['-1', () => reply(400, { success: false, errorCode: 3, message: 'מזהה ההצעה אינו תקין.' })],
  ])('PFE-15 shows "not found" for /proposals/%s, without asking again', async (id, answer) => {
    vi.useFakeTimers()
    const server = serve({ [`/proposals/${id}`]: answer })
    renderApp(`/proposals/${id}`)
    await tick(100)
    for (let minute = 0; minute < 3; minute++) await tick(MINUTE)
    expect(screen.getByRole('heading', { level: 1, name: 'ההצעה לא נמצאה' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(callsTo(server, `/proposals/${id}`)).toHaveLength(1)
    fireEvent.click(screen.getByRole('link', { name: 'לכל ההצעות' }))
    await tick(100)
    expect(location()).toBe('/')
    expect(screen.getByText('הצעה שבע')).toBeInTheDocument()
  })
})

describe('D. Security, accessibility and docs', () => {
  it.each(ATTACKS)('PFE-16 shows %s as text in the list, the page and the confirmation', async (attack) => {
    const text = `${attack} טקסט`
    const proposal = makeProposal({ id: 7, title: text, description: text, createdByName: text, createdByDepartment: text })
    serve({ '/proposals': () => listReply([proposal]), '/proposals/7': () => one(proposal) })
    const { user, unmount } = renderApp('/')
    const expectNoElements = () => expect(document.querySelector('main script, main img[src="x"], [role=dialog] img, [role=dialog] script')).toBeNull()
    await user.click(await screen.findByRole('link', { name: text }))
    expect(await screen.findByRole('heading', { level: 1, name: text })).toBeInTheDocument()
    expect(screen.getAllByText(text)).toHaveLength(4)
    expectNoElements()
    unmount()

    const form = await openForm({ title: text, description: text })
    await form.user.click(next())
    expect(await screen.findByRole('dialog')).toHaveTextContent(text)
    expectNoElements()
  })

  it.each(['/', '/proposals/7'])('PFE-17 leaves %s once when the session has expired', async (path) => {
    const server = serve({ '/proposals': () => fail(401, 8), '/proposals/7': () => fail(401, 8) })
    renderApp(path)
    await screen.findByRole('heading', { name: 'כניסה למערכת' })
    await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 300) }) })
    expect(location()).toBe('/login')
    expect(visitedPaths.filter((visited, index) => visited !== visitedPaths[index - 1])).toEqual([path, '/login'])
    expect(server.mock.calls.filter(([url]) => url.includes('/proposals'))).toHaveLength(1)
    expect(callsTo(server, '/auth/me')).toHaveLength(1)
  })

  it('PFE-17 leaves the form once, and every proposal request carries the cookie', async () => {
    const { server, user } = await openForm({ publish: () => fail(401, 8) })
    await publishForm(user)
    await screen.findByRole('heading', { name: 'כניסה למערכת' })
    expect(location()).toBe('/login')
    expect(posts(server)).toHaveLength(1)
    server.mock.calls.forEach(([, options]) => {
      expect(options.credentials).toBe('include')
      expect(Object.keys(options.headers)).not.toContain('Authorization')
    })
  })

  it.each(['נושא', 'פתיחה', 'סגירה'])('PFE-18 the "?" of %s opens by mouse, tap and keyboard, and closes', async (label) => {
    const { user } = await openForm({ topic: '' })
    const tip = screen.getByRole('button', { name: `הסבר: ${label}` })
    const expectOpen = async () => {
      expect(await screen.findByRole('tooltip')).toHaveTextContent(/[א-ת]{3}/)
      expect(tip).toHaveAccessibleDescription(/[א-ת]{3}/)
    }
    const expectClosed = () => waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())

    await user.hover(tip)
    await expectOpen()
    await user.keyboard('{Escape}')
    await expectClosed()
    await user.unhover(tip)

    await user.pointer({ keys: '[TouchA]', target: tip })
    await expectOpen()
    await user.pointer({ keys: '[TouchA]', target: document.body })
    await expectClosed()

    act(() => tip.blur())
    while (document.activeElement !== tip) await user.tab()
    await expectOpen()
    await user.keyboard('{Escape}')
    await expectClosed()
    expect(tip).toHaveFocus()
  })

  it('PFE-20 has the mobile notes and the standing rule, and no mobile code', () => {
    const notes = readFileSync('docs/mobile-readiness.md', 'utf8')
    for (const text of ['Stage 1', 'Stage 2', 'reCAPTCHA', 'SecureStore', 'AppState', 'FlatList', 'VITE_API_BASE_URL']) expect(notes).toContain(text)
    const rules = readFileSync('CLAUDE.md', 'utf8')
    expect(rules).toContain('at the end of EVERY feature stage (until React Native is implemented)')
    expect(rules).toContain('docs/mobile-readiness.md')
    const mobile = /react-native|\bexpo\b|expo-|AsyncStorage|SecureStore/i
    expect(readFileSync('package.json', 'utf8')).not.toMatch(mobile)
    readdirSync('src', { recursive: true })
      .filter((file) => /\.(jsx?|css)$/.test(file) && !file.includes('.test.'))
      .forEach((file) => expect(readFileSync(join('src', file), 'utf8'), file).not.toMatch(mobile))
  })
})
