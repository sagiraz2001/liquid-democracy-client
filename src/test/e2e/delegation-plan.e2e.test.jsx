// The Stage 4 client test plan, part 1: the navigation and the delegation page (DFE-01 to DFE-07, and
// parts of DFE-16 to DFE-20). The vote path, the results and the audits are in vote-path-plan.e2e.test.jsx.
// The layout parts (overflow, contrast, real scrolling) need a real browser: jsdom has no layout.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { syncServerClock } from '../../utils/serverClock.js'
import { HQ, NOA, OMER, OTHER_YOAV, TAL, TECH, YAEL, YOAV, serveCommunity } from '../fakeCommunity.js'
import { FakeEventSource } from '../fakeEventSource.js'
import { USER, bodyOf, callsTo, fail, makeProposal, mockServer, ok, renderApp, visitedPaths } from '../helpers.jsx'

const PATH = '/delegation'
const ME_PATH = '/delegations/me'
const PEOPLE_PATH = '/delegations/candidates'
const location = () => screen.getByTestId('location').textContent
const tick = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const button = (name) => screen.getByRole('button', { name })
const findButton = (name) => screen.findByRole('button', { name })
const card = (title) => screen.getByRole('heading', { level: 2, name: title }).closest('section')
const statusCard = () => card('מצב ההאצלה שלי')
const powerCard = () => card('כוח ההצבעה שמופקד אצלך')
const rows = () => within(screen.getByRole('list', { name: 'עובדי AirFlow' })).queryAllByRole('listitem')
const rowOf = ({ email }) => rows().find((row) => row.textContent.includes(email))
const shownEmails = () => rows().map((row) => row.querySelector('[dir="ltr"]').textContent)
const chooseButton = (person) => within(rowOf(person)).getByRole('button', { name: new RegExp(`${person.email}$`) })
const changes = (server) => callsTo(server, ME_PATH).filter(([, { method }]) => method !== 'GET')
const search = () => screen.getByRole('textbox', { name: 'חיפוש' })

async function openPage(delegates, overrides) {
  const community = serveCommunity(delegates, overrides)
  const view = renderApp(PATH)
  await screen.findByRole('heading', { level: 2, name: 'מצב ההאצלה שלי' })
  await FakeEventSource.opened()
  return { ...community, ...view }
}

let consoleError
beforeEach(() => {
  syncServerClock(new Date().toISOString())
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

describe('DFE-01 navigation', () => {
  const tab = (name) => within(screen.getByRole('navigation', { name: 'ניווט ראשי' })).getByRole('link', { name })

  it('DFE-01 moves between the two areas, marks the active one and starts at the top', async () => {
    serveCommunity()
    const { user } = renderApp('/')
    await screen.findByRole('heading', { name: 'שלום, דנה לוי' })
    expect(tab('הצעות')).toHaveAttribute('aria-current', 'page')
    expect(tab('האצלת קול')).not.toHaveAttribute('aria-current')
    const scrollTo = vi.spyOn(window, 'scrollTo')
    const bar = screen.getByRole('navigation', { name: 'ניווט ראשי' })
    await user.click(tab('האצלת קול'))
    expect(location()).toBe(PATH)
    expect(await screen.findByRole('heading', { level: 1, name: 'האצלת קול' })).toBeInTheDocument()
    expect(screen.getByText('בחרו עובד AirFlow שאתם סומכים עליו שייצג אתכם בשגרה — ותמיד תוכלו להצביע בעצמכם בכל הצעה שחשובה לכם.')).toBeInTheDocument()
    expect(tab('האצלת קול')).toHaveAttribute('aria-current', 'page')
    expect(tab('הצעות')).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('navigation', { name: 'ניווט ראשי' })).toBe(bar) // The bar stays mounted.
    expect(scrollTo).toHaveBeenCalledTimes(1)
    await user.click(tab('הצעות'))
    expect(location()).toBe('/')
  })

  it('DFE-01 keeps "הצעות" active on a proposal page', async () => {
    const proposal = makeProposal({ id: 7 })
    serveCommunity({}, { '/proposals/7': () => ok({ proposal, serverTime: new Date().toISOString() }) })
    renderApp('/proposals/7')
    await screen.findByRole('heading', { level: 1, name: proposal.title })
    expect(tab('הצעות')).toHaveAttribute('aria-current', 'true')
  })

  it('DFE-01 DFE-20 sends a guest to the login, with no trace of the page', async () => {
    mockServer()
    renderApp(PATH)
    await screen.findByRole('button', { name: 'התחברות' })
    expect(location()).toBe('/login')
  })
})

describe('Choosing a delegate', () => {
  it('DFE-02 searches by name, department and email, and filters by department', async () => {
    const { user } = await openPage()
    expect(rows()).toHaveLength(6)
    expect(screen.getByText('6 עובדי AirFlow')).toBeInTheDocument()
    await user.type(search(), 'נועה')
    expect(shownEmails()).toEqual([NOA.email])
    expect(screen.getByText('מוצגים 1 מתוך 6 עובדי AirFlow')).toBeInTheDocument()
    await user.click(button('ניקוי חיפוש'))
    expect(search()).toHaveValue('')
    expect(search()).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'ניקוי חיפוש' })).not.toBeInTheDocument()
    await user.type(search(), 'תחזוקת')
    expect(shownEmails()).toEqual([OMER.email, YOAV.email, OTHER_YOAV.email])
    await user.clear(search())
    await user.type(search(), '  TAL@Air ')
    expect(shownEmails()).toEqual([TAL.email])
    await user.clear(search())
    await user.click(button(/מחלקה/))
    await user.click(await screen.findByRole('option', { name: HQ }))
    expect(shownEmails()).toEqual([YAEL.email])
  })

  it('DFE-02 explains an empty result and resets it', async () => {
    const { user } = await openPage()
    await user.type(search(), 'אין כזה')
    expect(rows()).toHaveLength(0)
    await user.click(button('איפוס סינון'))
    expect(rows()).toHaveLength(6)
    expect(search()).toHaveValue('')
  })

  it('DFE-02 chooses: one PUT with the id only, the new status, a pill instead of the button', async () => {
    const { user, server } = await openPage({ [OMER.id]: YAEL.id })
    expect(within(statusCard()).getByText('כרגע את/ה מצביע/ה באופן עצמאי')).toBeInTheDocument()
    expect(within(statusCard()).getByText('הקול שלך נספר רק בהצעות שבהן תצביע/י בעצמך. אפשר לבחור נציג למטה בכל רגע.')).toBeInTheDocument()
    const choose = chooseButton(OMER)
    expect(choose).toHaveTextContent(/^בחר כנציג$/)
    await user.click(choose)
    await waitFor(() => expect(statusCard()).toHaveTextContent('אתה ← עומר כהן ← יעל ישראלי'))
    expect(changes(server)).toHaveLength(1)
    expect(changes(server)[0][1].method).toBe('PUT')
    expect(bodyOf(changes(server)[0])).toEqual({ delegateId: OMER.id })
    expect(within(statusCard()).getByText(OMER.email)).toHaveAttribute('dir', 'ltr')
    expect(within(statusCard()).getByText(TECH)).toBeInTheDocument()
    expect(within(rowOf(OMER)).getByText('הנציג הנוכחי שלך')).toBeInTheDocument()
    expect(within(rowOf(OMER)).queryByRole('button')).not.toBeInTheDocument()
    expect(rowOf(OMER)).toHaveFocus() // The pressed button is gone, and the keyboard keeps its place.
    expect(await screen.findByText('הנציג שלך עודכן: עומר כהן')).toBeInTheDocument()
    expect(chooseButton(NOA)).toHaveTextContent('החלף לנציג זה')
  })

  it('DFE-03 tells apart two people with the same name and department', async () => {
    const { user, server } = await openPage()
    await user.type(search(), 'יואב')
    expect(rows().map((row) => row.textContent)).toEqual([
      expect.stringContaining('yoav1@airflow.co.il'), expect.stringContaining('yoav2@airflow.co.il'),
    ])
    for (const row of rows()) expect(row.querySelector('bdi[dir="ltr"]')).toBeInTheDocument()
    await user.clear(search())
    await user.type(search(), 'yoav2')
    expect(rows()).toHaveLength(1)
    await user.click(button('בחר כנציג: יואב מזרחי, yoav2@airflow.co.il'))
    await waitFor(() => expect(statusCard()).toHaveTextContent('yoav2@airflow.co.il'))
    expect(bodyOf(changes(server)[0])).toEqual({ delegateId: OTHER_YOAV.id })
  })

  it('DFE-04 replaces, then cancels after an inline question, with one request each', async () => {
    const { user, server } = await openPage({ [USER.id]: OMER.id })
    await user.dblClick(chooseButton(NOA))
    await waitFor(() => expect(statusCard()).toHaveTextContent(NOA.email))
    expect(changes(server)).toHaveLength(1)

    await user.click(button('ביטול האצלה'))
    const question = await screen.findByRole('group', { name: 'אישור ביטול ההאצלה' })
    expect(changes(server)).toHaveLength(1)
    await user.click(within(question).getByRole('button', { name: 'חזרה' }))
    const ask = await findButton('ביטול האצלה')
    expect(ask).toHaveFocus()
    await user.click(ask)
    const confirmButton = await findButton('כן, לבטל')
    expect(confirmButton).toHaveFocus()
    // The answer waits, so the second click meets the lock.
    let answer
    const original = server.getMockImplementation()
    server.mockImplementation((url, options) => (
      options.method === 'DELETE' ? new Promise((resolve) => { answer = () => resolve(original(url, options)) }) : original(url, options)
    ))
    await user.dblClick(confirmButton)
    expect(confirmButton).toHaveAttribute('aria-busy', 'true')
    await act(async () => answer())
    expect(await within(statusCard()).findByText('כרגע את/ה מצביע/ה באופן עצמאי')).toBeInTheDocument()
    expect(changes(server).map(([, { method }]) => method)).toEqual(['PUT', 'DELETE'])
    expect(chooseButton(NOA)).toHaveTextContent('בחר כנציג')
    await waitFor(() => expect(within(statusCard()).getByRole('status')).toHaveFocus())
  })

  it('DFE-04 locks every button while a change is on its way, and keeps the focus', async () => {
    let answer
    const { user, getState, server } = await openPage({}, {})
    const original = server.getMockImplementation()
    server.mockImplementation((url, options) => (
      options.method === 'PUT' ? new Promise((resolve) => { answer = resolve }) : original(url, options)
    ))
    const choose = chooseButton(NOA)
    await user.click(choose)
    expect(choose).toHaveAttribute('aria-busy', 'true')
    expect(choose).toHaveFocus()
    expect(chooseButton(OMER)).toHaveAttribute('aria-disabled', 'true')
    await user.click(chooseButton(OMER))
    expect(changes(server)).toHaveLength(1)
    await act(async () => answer(ok({ ...getState(), delegate: NOA, outgoingChain: [NOA] })))
    await waitFor(() => expect(statusCard()).toHaveTextContent(NOA.email))
  })
})

describe('DFE-05 cycles', () => {
  it('DFE-05 warns in advance, and shows the path when the server refuses', async () => {
    // Noa → Omer → me. Choosing Noa would close a circle.
    const { user, server } = await openPage({ [USER.id]: YAEL.id, [NOA.id]: OMER.id, [OMER.id]: USER.id })
    for (const person of [NOA, OMER]) expect(within(rowOf(person)).getByText('יוצר מעגל האצלה')).toBeInTheDocument()
    expect(within(rowOf(TAL)).queryByText('יוצר מעגל האצלה')).not.toBeInTheDocument()
    await user.click(chooseButton(NOA))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      'לא ניתן לבחור בנועה לוי כנציג/ה — בחירה זו יוצרת מעגל האצלה: דנה לוי ← נועה לוי ← עומר כהן ← דנה לוי. הנציג הקודם שלך נשמר.',
    )
    expect(alert).not.toHaveTextContent('server text')
    expect(statusCard()).toHaveTextContent(YAEL.email)
    expect(changes(server)).toHaveLength(1)
    await user.click(button('סגירת ההודעה'))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('DFE-05 does not claim that a delegate was kept when there was none', async () => {
    const { user } = await openPage({ [OMER.id]: USER.id })
    await user.click(chooseButton(OMER))
    expect(await screen.findByRole('alert')).toHaveTextContent('דנה לוי ← עומר כהן ← דנה לוי. לא נבחר נציג.')
  })

  it('DFE-05 a live change updates who would create a cycle', async () => {
    const { delegates, getState } = await openPage()
    act(() => FakeEventSource.last.connect())
    delegates[NOA.id] = USER.id
    act(() => FakeEventSource.last.send(getState()))
    expect(await within(rowOf(NOA)).findByText('יוצר מעגל האצלה')).toBeInTheDocument()
  })
})

describe('DFE-06 who chose me', () => {
  it('DFE-06 shows the numbers, and an open list that updates in place', async () => {
    const { user, delegates, getState } = await openPage({ [YOAV.id]: USER.id, [NOA.id]: YOAV.id })
    act(() => FakeEventSource.last.connect())
    expect(await within(powerCard()).findByText('מתעדכן בזמן אמת')).toBeInTheDocument()
    expect(powerCard()).toHaveTextContent('1עובד/ת אחד/ת בחר/ה בך ישירות')
    expect(powerCard()).toHaveTextContent('2קולות מואצלים בסך הכול (כולל שרשראות)')
    const open = button('צפייה ברשימת המאצילים (1)')
    expect(open).toHaveAttribute('aria-haspopup', 'dialog')
    await user.click(open)
    const dialog = await screen.findByRole('dialog', { name: 'עובדים שבחרו בך כנציג' })
    expect(dialog).toHaveAccessibleDescription('רשימה זו גלויה לך בלבד.')
    expect(dialog).toHaveFocus() // Not on the first "?", which would open its text.
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    expect(within(dialog).getByText('מתעדכן אוטומטית')).toBeInTheDocument()
    expect(within(dialog).getByText(YOAV.email)).toHaveAttribute('dir', 'ltr')
    expect(within(dialog).getByText(TECH)).toBeInTheDocument()
    expect(dialog).toHaveTextContent('+1 בשרשרת')
    expect(dialog.textContent).not.toMatch(/(^|\s)@/)

    delegates[OTHER_YOAV.id] = USER.id
    act(() => FakeEventSource.last.send(getState()))
    expect(await within(dialog).findByText(OTHER_YOAV.email)).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(2)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(powerCard()).toHaveTextContent('2עובדים בחרו בך ישירות')
    expect(open).toHaveFocus()
  })

  it('DFE-06 explains an empty list, and closes on a click outside', async () => {
    const { user } = await openPage()
    await user.click(button('צפייה ברשימת המאצילים (0)'))
    expect(await screen.findByText('עדיין לא נבחרת כנציג על ידי עובדים אחרים ב-AirFlow.')).toBeInTheDocument()
    await user.click(document.querySelector('.bg-cockpit\\/55'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})

describe('DFE-07 the live connection', () => {
  const hide = (isHidden) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(isHidden ? 'hidden' : 'visible')
    fireEvent(document, new Event('visibilitychange'))
  }

  it('DFE-07 connects once with the cookie, only on this page, and closes on leaving', async () => {
    const { user } = await openPage()
    expect(FakeEventSource.all).toHaveLength(1)
    expect(new URL(FakeEventSource.last.url).pathname).toBe('/delegations/stream')
    expect(FakeEventSource.last.options).toEqual({ withCredentials: true })
    await user.click(screen.getByRole('link', { name: 'הצעות' }))
    await screen.findByRole('heading', { name: 'שלום, דנה לוי' })
    expect(FakeEventSource.active).toHaveLength(0)
  })

  it('DFE-07 disconnects while hidden, and first asks what happened on return', async () => {
    const { delegates } = await openPage()
    act(() => FakeEventSource.last.connect())
    act(() => hide(true))
    expect(FakeEventSource.active).toHaveLength(0)
    delegates[YOAV.id] = USER.id
    await act(async () => hide(false))
    await waitFor(() => expect(powerCard()).toHaveTextContent('1עובד/ת אחד/ת'))
    await waitFor(() => expect(FakeEventSource.active).toHaveLength(1))
    expect(FakeEventSource.all).toHaveLength(2)
  })

  it('DFE-07 refreshes calmly without a connection, and stops when it returns', async () => {
    vi.useFakeTimers()
    const { server, delegates } = serveCommunity()
    renderApp(PATH)
    await tick(1000)
    act(() => FakeEventSource.last.fail())
    await tick(300)
    expect(within(powerCard()).getByText('עדכון אוטומטי')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    delegates[YOAV.id] = USER.id
    await tick(10000)
    await tick(1000) // The number counts up.
    expect(powerCard()).toHaveTextContent('1עובד/ת אחד/ת')
    act(() => FakeEventSource.last.connect())
    await tick(300)
    expect(within(powerCard()).getByText('מתעדכן בזמן אמת')).toBeInTheDocument()
    const before = callsTo(server, ME_PATH).length
    await tick(30000)
    expect(callsTo(server, ME_PATH)).toHaveLength(before)
  })

  it('DFE-07 ignores a state that is older than the one on the page', async () => {
    const { getState } = await openPage({ [USER.id]: OMER.id })
    act(() => FakeEventSource.last.connect())
    act(() => FakeEventSource.last.send({ ...getState(), delegate: null, outgoingChain: [], serverTime: '2020-01-01T00:00:00Z' }))
    expect(statusCard()).toHaveTextContent(OMER.email)
  })

  it('DFE-07 many quick changes load the list at most once more after the running request', async () => {
    const { server, getState } = await openPage()
    act(() => FakeEventSource.last.connect())
    const before = callsTo(server, PEOPLE_PATH).length
    await act(async () => { for (let i = 0; i < 20; i += 1) FakeEventSource.last.send(getState()) })
    await waitFor(() => expect(callsTo(server, PEOPLE_PATH)).toHaveLength(before + 2))
  })
})

describe('DFE-16 errors', () => {
  it.each([
    [400, 15, 'אי אפשר לבחור בעצמך כנציג.'],
    [404, 17, 'העובד/ת שנבחר/ה כבר לא מופיע/ה ברשימת עובדי AirFlow.'],
    [429, 18, 'בוצעו יותר מדי שינויי נציג בזמן קצר. נסו שוב בעוד דקה.'],
    [404, 9, 'האצלת קול פתוחה רק לעובדי AirFlow שרשומים בקהילה.'],
    [500, 10, 'לא הצלחנו לטפל בבקשה בגלל תקלה בשרת. נסו שוב בעוד רגע.'],
  ])('DFE-16 HTTP %i, code %i: a Hebrew text, and the old delegate stays', async (status, code, text) => {
    const { user, server } = await openPage({ [USER.id]: YAEL.id })
    const original = server.getMockImplementation()
    server.mockImplementation((url, options) => (options.method === 'PUT' ? Promise.resolve(fail(status, code)) : original(url, options)))
    await user.click(chooseButton(NOA))
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(statusCard()).toHaveTextContent(YAEL.email)
    expect(chooseButton(NOA)).not.toHaveAttribute('aria-disabled')
  })

  it('DFE-16 no answer: says that the change may not be saved, beside the cancel button', async () => {
    const { user, server } = await openPage({ [USER.id]: YAEL.id })
    const original = server.getMockImplementation()
    server.mockImplementation((url, options) => (options.method === 'DELETE' ? Promise.reject(new TypeError('Failed to fetch')) : original(url, options)))
    await user.click(button('ביטול האצלה'))
    await user.click(await findButton('כן, לבטל'))
    expect(await within(statusCard()).findByRole('alert')).toHaveTextContent('לא התקבלה תשובה מהשרת, וייתכן שהשינוי לא נשמר.')
    expect(statusCard()).toHaveTextContent(YAEL.email)
  })

  it('DFE-16 a saved change whose answer was lost appears, also when an older request is still running', async () => {
    vi.useFakeTimers()
    const { server } = serveCommunity({ [USER.id]: YAEL.id })
    renderApp(PATH)
    await tick(1000)
    const original = server.getMockImplementation()
    let answerOldRequest
    // The next GET reads Yael, and its answer is slow.
    server.mockImplementationOnce(async (url, options) => {
      const old = await original(url, options)
      return new Promise((resolve) => { answerOldRequest = () => resolve(old) })
    })
    await tick(60000)
    expect(answerOldRequest).toBeDefined()
    // The server saves Noa, but the answer never arrives.
    server.mockImplementationOnce(async (url, options) => {
      await original(url, options)
      throw new TypeError('Failed to fetch')
    })
    fireEvent.click(chooseButton(NOA))
    await tick(1000)
    expect(statusCard()).toHaveTextContent(NOA.email)
    await act(async () => answerOldRequest())
    await tick(1000)
    expect(statusCard()).toHaveTextContent(NOA.email)
  })

  it('DFE-16 an expired session leads to the login', async () => {
    const { user, server } = await openPage()
    const original = server.getMockImplementation()
    server.mockImplementation((url, options) => (options.method === 'PUT' ? Promise.resolve(fail(401, 8)) : original(url, options)))
    await user.click(chooseButton(NOA))
    await screen.findByRole('button', { name: 'התחברות' })
    expect(location()).toBe('/login')
    expect(visitedPaths).toContain('/login')
    expect(FakeEventSource.active).toHaveLength(0)
  })

  it('DFE-16 a page that could not load offers a retry, and then works', async () => {
    let isDown = true
    const { server } = serveCommunity()
    const original = server.getMockImplementation()
    server.mockImplementation((url, options) => (isDown && url.includes('/delegations/') ? Promise.resolve(fail(503, 1)) : original(url, options)))
    const { user } = renderApp(PATH)
    expect(await screen.findByRole('alert')).toHaveTextContent('הנתונים לא נטענו.')
    isDown = false
    await user.click(button('נסו שוב'))
    expect(await screen.findByRole('heading', { level: 2, name: 'בחירה או החלפה של נציג' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })
})

describe('Texts and security', () => {
  it('DFE-18 explains the page with help tips', async () => {
    await openPage({ [USER.id]: OMER.id, [YOAV.id]: USER.id, [NOA.id]: YOAV.id })
    const user = userEvent.setup()
    for (const [label, text] of [
      ['שרשרת ההאצלה', 'אם הנציג שלך לא יצביע בעצמו בהצעה מסוימת, הקול שלך ימשיך אוטומטית לנציג שלו.'],
      ['קולות מואצלים', 'אם הצבעת ישירות בהצעה פתוחה, הקול שלך ושל כל מי שמאציל אליך בשרשרת (שלא הצביע בעצמו) נספרים יחד.'],
      ['קולות מואצלים', 'כשתצביע/י ישירות, עובדים שקולם נספר דרכך יראו במסלול הקול שלהם את הבחירה שנספרה עבורם.'],
      ['האצלת קול', 'הצבעה אישית שלך תמיד גוברת'],
    ]) {
      await user.click(button(`הסבר: ${label}`))
      expect(await screen.findByRole('tooltip')).toHaveTextContent(text)
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
    }
  })

  it('DFE-20 shows a name with HTML as plain text, and sends the cookie with every request', async () => {
    const evil = { ...NOA, fullName: '<img src=x onerror=alert(1)>', isCurrentDelegate: false, wouldCreateCycle: false }
    const { server } = await openPage({}, {
      [PEOPLE_PATH]: () => ok({ candidates: [evil], departments: [], serverTime: new Date().toISOString() }),
    })
    expect(within(rows()[0]).getByText(evil.fullName)).toBeInTheDocument()
    expect(document.querySelector('ul img')).toBeNull()
    for (const [, options] of server.mock.calls) expect(options.credentials).toBe('include')
  })
})
