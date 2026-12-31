// The navigation test plan (NAV-01 to NAV-10): every login lands on the clean dashboard, wherever
// the last session ended.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../../App.jsx'
import { PASSWORD, USER, callsTo, makeProposal, mockAccountServer, renderApp, visitedPaths } from '../helpers.jsx'

const HOUR = 3600000
const OMER = { id: 2, email: 'omer@airflow.co.il', fullName: 'עומר כהן', department: null }
const PROPOSALS = [
  makeProposal({ id: 1, title: 'הצעה פתוחה' }),
  makeProposal({ id: 2, title: 'הצעה מתוכננת', opensIn: HOUR, closesIn: 2 * HOUR }),
  makeProposal({ id: 3, title: 'הצעה סגורה', opensIn: -2 * HOUR, closesIn: -HOUR }),
]
const DEEP_ROUTES = [
  ['/proposals/new', 'הצעה חדשה'],
  ['/proposals/1', 'הצעה פתוחה'],
  ['/proposals/2', 'הצעה מתוכננת'],
  ['/proposals/3', 'הצעה סגורה'],
  ['/proposals/999999', 'ההצעה לא נמצאה'],
  ['/proposals/abc', 'ההצעה לא נמצאה'],
]

const location = () => screen.getByTestId('location').textContent
const findHeading = (name) => screen.findByRole('heading', { level: 1, name })
const findDashboard = (user = USER) => findHeading(`שלום, ${user.fullName}`)
const findLogin = () => findHeading('כניסה למערכת')
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

/** Logged in as Dana, on `path`. */
function openAs(path, email = USER.email) {
  const accounts = { [USER.email]: { password: PASSWORD, user: USER }, [OMER.email]: { password: PASSWORD, user: OMER } }
  const account = mockAccountServer(accounts, PROPOSALS)
  account.setSession(email)
  return { ...account, ...renderApp(path) }
}

async function logout() {
  fireEvent.click(await screen.findByRole('button', { name: 'התנתקות' }))
  await findLogin()
}

async function login(user = USER) {
  type('אימייל', user.email)
  type('סיסמה', PASSWORD)
  fireEvent.click(screen.getByRole('button', { name: 'התחברות' }))
  await findDashboard(user)
}

/** Another tab logged in or out. The wait lets the message arrive and the check finish. */
async function changeInOtherTab() {
  const otherTab = new BroadcastChannel('airflow-auth')
  await act(async () => {
    otherTab.postMessage('session-changed')
    await new Promise((resolve) => { setTimeout(resolve, 50) })
  })
  otherTab.close()
}

/** After the first login page, only the dashboard was opened: not even a short stop elsewhere. */
function expectOnlyDashboardSince(start) {
  expect(location()).toBe('/')
  expect([...new Set(visitedPaths.slice(start))]).toEqual(['/'])
}

describe('logout, then login', () => {
  it.each(['/?status=OPEN&topic=SAFETY', '/?status=CLOSED', '/?topic=WELFARE'])('NAV-01 forgets the filters of %s', async (path) => {
    const { server } = openAs(path)
    await findDashboard()
    await logout()
    expect(location()).toBe('/login')
    const before = visitedPaths.length
    await login()
    expectOnlyDashboardSince(before)
    expect(await screen.findByRole('button', { name: 'הכול 3' })).toHaveAttribute('aria-pressed', 'true')
    expect(new URL(callsTo(server, '/proposals').at(-1)[0]).search).toBe('')
  })

  it('NAV-02 forgets a half-written proposal', async () => {
    const { user } = openAs('/proposals/new')
    await findHeading('הצעה חדשה')
    type(/^כותרת/, 'טקסט שלא נשמר')
    type(/^תיאור/, 'תיאור שלא נשמר בשום מקום')
    await logout()
    expect(location()).toBe('/login')
    await login()
    expect(location()).toBe('/')
    await user.click(screen.getAllByRole('link', { name: 'הצעה חדשה' })[0])
    await findHeading('הצעה חדשה')
    expect(screen.getByLabelText(/^כותרת/)).toHaveValue('')
    expect(screen.getByLabelText(/^תיאור/)).toHaveValue('')
  })

  it.each(DEEP_ROUTES)('NAV-02, NAV-03, NAV-04 does not go back to %s', async (path, heading) => {
    openAs(path)
    await findHeading(heading)
    await logout()
    expect(location()).toBe('/login')
    const before = visitedPaths.length
    await login()
    expectOnlyDashboardSince(before)
  })

  it('NAV-05 stays on the dashboard', async () => {
    openAs('/')
    await findDashboard()
    await logout()
    expect(location()).toBe('/login')
    await login()
    expect(location()).toBe('/')
  })

  it.each(['/proposals/1', '/proposals/new', '/?status=OPEN'])('NAV-06 a new account made after leaving %s starts on the dashboard', async (path) => {
    openAs(path)
    await logout()
    fireEvent.click(screen.getByRole('link', { name: 'הרשמה' }))
    await findHeading('יצירת חשבון')
    expect(location()).toBe('/register')
    type('שם מלא', 'נועה לוי')
    type('אימייל', 'noa@airflow.co.il')
    type('סיסמה', PASSWORD)
    type('אימות סיסמה', PASSWORD)
    const before = visitedPaths.length
    fireEvent.click(screen.getByRole('button', { name: 'יצירת חשבון' }))
    await findDashboard({ fullName: 'נועה לוי' })
    expectOnlyDashboardSince(before)
  })

  it.each(DEEP_ROUTES)('NAV-07 the next user does not get %s', async (path, heading) => {
    openAs(path)
    await findHeading(heading)
    await logout()
    const before = visitedPaths.length
    await login(OMER)
    expectOnlyDashboardSince(before)
  })
})

describe('the session ends without the logout button', () => {
  it.each(['/proposals/1', '/proposals/new', '/?status=OPEN&topic=SAFETY'])('NAV-08 another tab logs out while this one shows %s', async (path) => {
    const { setSession } = openAs(path)
    await screen.findByRole('button', { name: 'התנתקות' })
    setSession(null)
    await changeInOtherTab()
    await findLogin()
    expect(location()).toBe('/login')
    await login()
    expect(location()).toBe('/')
  })

  it.each(['/proposals/1', '/proposals/new', '/?status=OPEN'])('NAV-08 another tab logs in while this one was sent out of %s', async (path) => {
    const { setSession } = openAs(path)
    await logout()
    setSession(USER.email)
    await changeInOtherTab()
    await findDashboard()
    expect(location()).toBe('/')
  })

  it.each(['/proposals/1', '/proposals/new', '/?status=OPEN'])('NAV-07, NAV-08 another tab replaces the user while this one shows %s', async (path) => {
    const { setSession } = openAs(path)
    await screen.findByRole('button', { name: 'התנתקות' })
    setSession(OMER.email)
    await changeInOtherTab()
    await findDashboard(OMER)
    expect(location()).toBe('/')
  })

  it('NAV-08 the same user logging in again elsewhere does not move this tab', async () => {
    openAs('/proposals/1')
    await findHeading('הצעה פתוחה')
    await changeInOtherTab()
    expect(location()).toBe('/proposals/1')
  })

  it.each(['/proposals/1', '/?status=OPEN'])('NAV-09 a 401 while reading %s', async (path) => {
    const { setSession } = openAs(path)
    // Both lead to the list, which answers 401 once the session is gone.
    const next = path === '/proposals/1' ? ['link', 'חזרה להצעות'] : ['button', 'סגורות 1']
    await screen.findByRole(path === '/proposals/1' ? 'heading' : 'link', { name: 'הצעה פתוחה' })
    setSession(null)
    fireEvent.click(screen.getByRole(next[0], { name: next[1] }))
    await findLogin()
    expect(location()).toBe('/login')
    await login()
    expect(location()).toBe('/')
  })

  it.each(DEEP_ROUTES.map(([path]) => path))('NAV-09 opening %s with an expired session', async (path) => {
    openAs(path, null)
    await findLogin()
    expect(location()).toBe('/login')
    await login()
    expect(location()).toBe('/')
  })

  it('NAV-09 a 401 when publishing', async () => {
    const { user, setSession, server } = openAs('/proposals/new')
    await findHeading('הצעה חדשה')
    type(/^כותרת/, 'הסעות למשמרות לילה')
    type(/^תיאור/, 'הסעה מסודרת לעובדי הלילה')
    await user.click(screen.getByRole('button', { name: /^נושא/ }))
    await user.click(await screen.findByRole('option', { name: 'כללי' }))
    await user.click(screen.getByRole('button', { name: 'המשך לאישור הפרסום' }))
    setSession(null)
    await user.click(await screen.findByRole('button', { name: 'פרסום ההצעה' }))
    await findLogin()
    expect(callsTo(server, '/proposals').filter(([, { method }]) => method === 'POST')).toHaveLength(1)
    expect(location()).toBe('/login')
    await login()
    expect(location()).toBe('/')
  })
})

describe('NAV-10', () => {
  const targets = ['https://evil.com', '//evil.com', '/\\evil.com', 'javascript:alert(1)', '/proposals/1', '/?status=OPEN']
  it.each(['redirect', 'returnTo', 'from', 'next'].flatMap((name) => targets.map((target) => [name, target])))(
    'NAV-10 ?%s=%s never decides where login leads',
    async (name, target) => {
      openAs(`/login?${name}=${encodeURIComponent(target)}`, null)
      await findLogin()
      const before = visitedPaths.length
      await login()
      expectOnlyDashboardSince(before)
    },
  )

  describe('with the real browser history', () => {
    afterEach(() => window.history.replaceState(null, '', '/'))

    it('NAV-10 Back after logout never shows a protected screen, and login still leads home', async () => {
      const user = userEvent.setup()
      const { setSession } = mockAccountServer({ [USER.email]: { password: PASSWORD, user: USER } }, PROPOSALS)
      setSession(USER.email)
      window.history.replaceState(null, '', '/')
      render(<BrowserRouter><App /></BrowserRouter>)
      await user.click(await screen.findByRole('link', { name: 'הצעה פתוחה' }))
      await findHeading('הצעה פתוחה')
      await user.click(screen.getByRole('link', { name: 'חזרה להצעות' }))
      await user.click(await screen.findByRole('link', { name: 'הצעה סגורה' }))
      await findHeading('הצעה סגורה')
      await logout()

      const seen = []
      const observer = new MutationObserver(() => seen.push(document.body.textContent))
      observer.observe(document.body, { childList: true, subtree: true, characterData: true })
      for (let step = 0; step < 3; step += 1) {
        await act(async () => {
          window.history.back()
          await new Promise((resolve) => { setTimeout(resolve, 60) })
        })
        await waitFor(() => expect(window.location.pathname + window.location.search).toBe('/login'))
        expect(screen.getByRole('heading', { name: 'כניסה למערכת' })).toBeInTheDocument()
      }
      observer.disconnect()
      expect(seen.join()).not.toMatch(/הצעה פתוחה|הצעה סגורה|שלום,/)

      await login()
      expect(window.location.pathname + window.location.search).toBe('/')
      cleanup()
    })
  })
})

describe('scroll position', () => {
  const TOP = { top: 0, left: 0, behavior: 'instant' }
  afterEach(() => vi.restoreAllMocks())

  it('takes the scroll position over from the browser', () => {
    expect(window.history.scrollRestoration).toBe('manual')
  })

  it.each(['/', '/proposals/1', '/login'])('starts at the top when %s is loaded or refreshed', async (path) => {
    const scroll = vi.spyOn(window, 'scrollTo')
    openAs(path)
    expect(scroll).toHaveBeenCalledWith(TOP) // Already with the loading screen.
    await screen.findByRole('heading', { level: 1 })
    scroll.mock.calls.forEach((args) => expect(args).toEqual([TOP]))
  })

  it('starts every page at the top, also on Back, but does not scroll when a filter is chosen', async () => {
    const { setSession } = openAs('/')
    cleanup()
    setSession(USER.email)
    window.history.replaceState(null, '', '/')
    const scroll = vi.spyOn(window, 'scrollTo')
    const user = userEvent.setup()
    render(<BrowserRouter><App /></BrowserRouter>)
    await findDashboard()

    scroll.mockClear()
    await user.click(await screen.findByRole('button', { name: /^פתוחות \d/ }))
    await waitFor(() => expect(window.location.search).toBe('?status=OPEN'))
    expect(scroll).not.toHaveBeenCalled()

    await user.click(await screen.findByRole('link', { name: 'הצעה פתוחה' }))
    await findHeading('הצעה פתוחה')
    expect(scroll.mock.calls).toEqual([[TOP]])

    scroll.mockClear()
    act(() => window.history.back())
    await findDashboard()
    expect(scroll.mock.calls).toEqual([[TOP]])
    cleanup()
    window.history.replaceState(null, '', '/')
  })
})
