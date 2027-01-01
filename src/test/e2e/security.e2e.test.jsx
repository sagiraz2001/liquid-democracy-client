// Client pen-tests: what a hostile user, link, server answer or second tab can do to the app.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PASSWORD, USER, bodyOf, callsTo, fail, googlePromise, mockAccountServer, mockServer, ok, renderApp, reply, visitedPaths } from '../helpers.jsx'

const INVALID_CREDENTIALS = 'אימייל או סיסמה שגויים.'
const INTERNAL = 'שגיאת שרת בלתי צפויה, נא לנסות שוב.'
const CAPTCHA_FAILED = 'אימות האבטחה (reCAPTCHA) נכשל, נא לנסות שוב.'
const DANA = { password: PASSWORD, user: USER }
const OMER = { password: 'Omer#Pass99', user: { id: 2, email: 'omer@airflow.co.il', fullName: 'עומר כהן', department: null } }
const twoAccounts = () => ({ [USER.email]: DANA, [OMER.user.email]: OMER })

const loginButton = () => screen.getByRole('button', { name: 'התחברות' })
const passwordField = () => screen.getByLabelText('סיסמה')
const findDashboard = (name = USER.fullName) => screen.findByRole('heading', { name: `שלום, ${name}` })
const findLogin = () => screen.findByRole('heading', { name: 'כניסה למערכת' })
const path = () => screen.getByTestId('location').textContent

function fillLogin(email = USER.email, password = PASSWORD) {
  fireEvent.change(screen.getByLabelText('אימייל'), { target: { value: email } })
  fireEvent.change(passwordField(), { target: { value: password } })
}

async function login(account) {
  await findLogin()
  fillLogin(account.user.email, account.password)
  fireEvent.click(loginButton())
  await findDashboard(account.user.fullName)
}

function fillRegister(values) {
  const labels = { fullName: 'שם מלא', email: 'אימייל', password: 'סיסמה', confirmPassword: 'אימות סיסמה' }
  for (const [name, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(labels[name]), { target: { value } })
  }
}

/** The tab becomes visible again after the user was in another one. */
async function returnToTab() {
  await act(async () => {}) // The heading can appear a moment before React attaches the listener.
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
}

/** Another tab logged in or out. The wait lets the message arrive and the check finish. */
async function changeInOtherTab() {
  const otherTab = new BroadcastChannel('airflow-auth')
  await act(async () => {
    otherTab.postMessage('session-changed')
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
  otherTab.close()
}

/** Every place in the page where a secret could be read by a script or a person. */
function expectNoTrace(secret) {
  expect(document.documentElement.outerHTML).not.toContain(secret)
  expect(document.cookie).not.toContain(secret)
  expect(window.location.href + path()).not.toContain(secret)
  const globals = Object.keys(window).filter((key) => typeof window[key] === 'string').map((key) => window[key])
  expect(globals.join()).not.toContain(secret)
}

const consoleMethods = ['log', 'info', 'debug', 'warn', 'error']
let setItem
let consoleSpies
beforeEach(() => {
  setItem = vi.spyOn(Storage.prototype, 'setItem')
  consoleSpies = consoleMethods.map((method) => vi.spyOn(console, method))
  window.alert = vi.fn()
})
afterEach(() => {
  // These hold for every test in this file.
  expect(setItem).not.toHaveBeenCalled()
  expect(localStorage.length).toBe(0)
  expect(sessionStorage.length).toBe(0)
  expect(window.alert).not.toHaveBeenCalled()
  for (const spy of consoleSpies) {
    expect(JSON.stringify(spy.mock.calls)).not.toContain(PASSWORD)
    spy.mockRestore()
  }
  setItem.mockRestore()
  document.querySelectorAll('script[src*="recaptcha"]').forEach((script) => script.remove())
})

describe('storage audit', () => {
  it('register, reload, logout and login leave no trace of the password anywhere', async () => {
    const { server } = mockAccountServer()
    const { unmount } = renderApp('/register')
    await screen.findByLabelText('שם מלא')
    fillRegister({ fullName: USER.fullName, email: USER.email, password: PASSWORD, confirmPassword: PASSWORD })
    await waitFor(() => expectNoTrace(PASSWORD)) // Also while it is still in the fields
    fireEvent.click(screen.getByRole('button', { name: 'יצירת חשבון' }))
    await findDashboard()
    expectNoTrace(PASSWORD)
    unmount()

    const { user } = renderApp('/') // F5
    await findDashboard()
    await user.click(screen.getByRole('button', { name: 'התנתקות' }))
    await login(DANA) // The new account works.
    expectNoTrace(PASSWORD)
    for (const [url, options] of server.mock.calls) {
      expect(options.credentials, url).toBe('include')
      expect(options.headers.Authorization, url).toBeUndefined()
      expect(url).not.toContain('?')
    }
  })

  it.each(['hidden', 'revealed'])('a %s password is not written into the HTML', async (mode) => {
    mockServer()
    const { user } = renderApp('/login')
    await findLogin()
    if (mode === 'revealed') await user.click(screen.getByRole('button', { name: 'הצגת סיסמה' }))
    expect(passwordField()).toHaveAttribute('type', mode === 'revealed' ? 'text' : 'password')
    await user.type(passwordField(), PASSWORD)
    expect(passwordField()).toHaveValue(PASSWORD)
    expect(passwordField()).not.toHaveAttribute('value')
    await user.click(screen.getByRole('button', { name: /^(הצגת|הסתרת) סיסמה/ }))
    expect(passwordField()).toHaveValue(PASSWORD)
    expect(passwordField()).not.toHaveAttribute('value')
  })
})

describe('login does not reveal which accounts exist', () => {
  it.each([
    ['unknown email', 'nobody@airflow.co.il', PASSWORD],
    ['existing email, wrong password', USER.email, 'Wrong@Pass1'],
    ['SQL injection as the password', USER.email, "' OR 1=1--"],
  ])('%s: the same generic error', async (_, email, password) => {
    const { server } = mockAccountServer(twoAccounts())
    renderApp('/login')
    await findLogin()
    fillLogin(email, password)
    fireEvent.click(loginButton())
    expect((await screen.findByRole('alert')).textContent).toBe(INVALID_CREDENTIALS)
    expect(bodyOf(callsTo(server, '/auth/login')[0])).toEqual({ email, password, captchaToken: '' })
    expect(passwordField()).toHaveAttribute('type', 'password')
    expect(loginButton()).toBeEnabled()
    expect(path()).toBe('/login')
  })
})

describe('open redirect', () => {
  const targets = ['https://evil.com', '//evil.com', '/\\evil.com', '/\t/evil.com', 'javascript:alert(1)', 'data:text/html,x', '/x/..//evil.com']
  it.each(['redirect', 'returnTo', 'next'].flatMap((name) => targets.map((target) => [name, target])))(
    '?%s=%j is ignored after a real login',
    async (name, target) => {
      mockAccountServer(twoAccounts())
      renderApp(`/login?${name}=${encodeURIComponent(target)}`)
      await login(DANA)
      expect(path()).toBe('/')
      // An unsafe target would appear here before the unknown-path rule sends it to "/".
      expect([...new Set(visitedPaths)]).toEqual(['/login', '/'])
    },
  )
})

describe('XSS', () => {
  const payloads = ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>']
  const expectInert = () => expect(document.querySelector('body script, img[src="x"], [onerror]')).toBeNull()

  it.each(payloads)('%s in every profile field is plain text', async (payload) => {
    mockServer({ '/auth/me': () => ok({ user: { id: 1, email: payload, fullName: payload, department: payload } }) })
    const { user } = renderApp('/')
    await findDashboard(payload)
    await user.click(screen.getByRole('button', { name: (name) => name.startsWith(payload) }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getAllByText(payload)).toHaveLength(3)
    expectInert()
  })

  it.each(payloads)('%s in an error answer is never shown', async (payload) => {
    mockServer({ '/auth/login': () => reply(400, { success: false, errorCode: payload, message: payload }) })
    renderApp('/login')
    await findLogin()
    fillLogin()
    fireEvent.click(loginButton())
    expect((await screen.findByRole('alert')).textContent).toBe(INTERNAL)
    expect(document.body).not.toHaveTextContent(payload)
    expectInert()
  })
})

describe('server errors when client validation is bypassed', () => {
  it.each([
    ['400', () => fail(400, 3), INVALID_CREDENTIALS],
    ['401', () => fail(401, 5), INVALID_CREDENTIALS],
    ['403', () => fail(403, 6), CAPTCHA_FAILED],
    ['409', () => fail(409, 4), 'כתובת האימייל כבר רשומה במערכת.'],
    ['429', () => fail(429, 7), 'בוצעו יותר מדי ניסיונות כושלים — נא להמתין דקה ולנסות שוב.'],
    ['429 without JSON', () => new Response('Too Many Requests', { status: 429 }), 'בוצעו יותר מדי ניסיונות כושלים — נא להמתין דקה ולנסות שוב.'],
    ['500', () => fail(500, 10), INTERNAL],
    ['500 with a stack trace', () => new Response('java.sql.SQLException at com.college', { status: 500 }), INTERNAL],
    ['500 database', () => fail(500, 1), 'השירות אינו זמין כרגע, נא לנסות שוב בעוד רגע.'],
    ['200 without a user', () => ok(), INTERNAL],
    ['network failure', () => { throw new TypeError('Failed to fetch') }, 'אין חיבור לשרת. נא לבדוק שהשרת פועל ולנסות שוב.'],
  ])('%s: a clean message, an unlocked form, and a retry that works', async (_, answer, message) => {
    let isBroken = true
    const server = mockServer({ '/auth/login': () => (isBroken ? answer() : ok({ user: USER })) })
    renderApp('/login')
    await findLogin()
    fillLogin()
    fireEvent.click(loginButton())
    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(loginButton()).toBeEnabled()
    expect(screen.getByLabelText('אימייל')).toHaveValue(USER.email)
    isBroken = false
    fireEvent.click(loginButton())
    await findDashboard()
    expect(callsTo(server, '/auth/login')).toHaveLength(2)
  })
})

describe('session isolation', () => {
  it('user B sees nothing of user A', async () => {
    mockAccountServer(twoAccounts())
    const { user } = renderApp('/login')
    await login(DANA)
    await user.click(screen.getByRole('button', { name: 'התנתקות' }))
    await findLogin()
    expect(passwordField()).toHaveValue('')
    expect(screen.getByLabelText('אימייל')).toHaveValue('')
    await login(OMER)
    for (const secret of [USER.fullName, USER.email, USER.department]) {
      expect(document.documentElement.outerHTML).not.toContain(secret)
    }
  })

  it('shows the right user, with closed dialogs, when another tab switched accounts', async () => {
    const { setSession } = mockAccountServer(twoAccounts())
    const { user } = renderApp('/login')
    await login(DANA)
    await user.click(screen.getByRole('button', { name: /^דנה לוי/ }))
    await screen.findByRole('dialog')
    setSession(OMER.user.email)
    await changeInOtherTab()
    await findDashboard(OMER.user.fullName)
    await waitFor(() => expect(document.body).not.toHaveTextContent(USER.fullName))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('tells other tabs about login and logout once each, without user data', async () => {
    const otherTab = new BroadcastChannel('airflow-auth')
    const messages = []
    otherTab.onmessage = (event) => messages.push(event.data)
    mockAccountServer(twoAccounts())
    const { user } = renderApp('/login')
    await login(DANA)
    await waitFor(() => expect(messages).toEqual(['session-changed']))
    await user.click(screen.getByRole('button', { name: 'התנתקות' }))
    await findLogin()
    await waitFor(() => expect(messages).toEqual(['session-changed', 'session-changed']))
    otherTab.close()
  })

  it('a guest sends /auth/me once, however often the window gets the focus', async () => {
    const { server } = mockAccountServer()
    renderApp('/login')
    await findLogin()
    await act(async () => {
      for (let i = 0; i < 200; i += 1) {
        window.dispatchEvent(new Event('focus'))
        document.dispatchEvent(new Event('visibilitychange'))
      }
      await new Promise((resolve) => setTimeout(resolve, 300))
    })
    expect(callsTo(server, '/auth/me')).toHaveLength(1)

    await changeInOtherTab() // One message, one check, even though the answer is 401 again.
    expect(callsTo(server, '/auth/me')).toHaveLength(2)
  })

  it('a logged-in user who switches tabs quickly causes one check', async () => {
    const { server } = mockAccountServer(twoAccounts())
    renderApp('/login')
    await login(DANA)
    const before = callsTo(server, '/auth/me').length
    for (let i = 0; i < 50; i += 1) await returnToTab()
    expect(callsTo(server, '/auth/me')).toHaveLength(before + 1)
  })

  it('leaves the dashboard when the session was revoked, without a redirect loop', async () => {
    const { server, setSession } = mockAccountServer(twoAccounts())
    renderApp('/login')
    await login(DANA)
    await screen.findByText('עדיין אין הצעות') // Otherwise the request for the list could be the first to notice.
    setSession(null)
    const before = callsTo(server, '/auth/me').length
    await returnToTab()
    await findLogin()
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 200)) })
    expect(callsTo(server, '/auth/me')).toHaveLength(before + 1)
    expect(path()).toBe('/login')
    expect(document.body).not.toHaveTextContent(USER.fullName)
  })

  it('checks the session again when Back restores the page from memory', async () => {
    const { setSession } = mockAccountServer(twoAccounts())
    renderApp('/login')
    await login(DANA)
    setSession(null)
    const event = new Event('pageshow')
    Object.defineProperty(event, 'persisted', { value: true })
    act(() => { window.dispatchEvent(event) })
    expect(document.body).not.toHaveTextContent(USER.fullName) // Hidden at once, before the answer
    await findLogin()
  })

  it('keeps the user when the check cannot reach the server', async () => {
    let isDown = false
    const server = mockServer({ '/auth/me': () => { if (isDown) throw new TypeError('x'); return ok({ user: USER }) } })
    renderApp('/')
    await findDashboard()
    isDown = true
    await returnToTab()
    expect(callsTo(server, '/auth/me')).toHaveLength(2)
    expect(screen.getByRole('heading', { name: /שלום/ })).toBeInTheDocument()
  })

  it('ignores a session answer that arrives after logout', async () => {
    let answerLate
    let isLate = false
    mockServer({ '/auth/me': () => (isLate ? new Promise((resolve) => { answerLate = resolve }) : ok({ user: USER })) })
    const { user } = renderApp('/')
    await findDashboard()
    isLate = true
    await returnToTab()
    await user.click(screen.getByRole('button', { name: 'התנתקות' }))
    await findLogin()
    await act(async () => { answerLate(ok({ user: USER })) })
    expect(screen.queryByText(new RegExp(USER.fullName))).not.toBeInTheDocument()
    expect(path()).toBe('/login')
  })

  it('ignores a "not logged in" answer that arrives after login', async () => {
    let answerLate
    let calls = 0
    mockServer({ '/auth/me': () => (++calls === 1 ? fail(401, 8) : new Promise((resolve) => { answerLate = resolve })) })
    renderApp('/login')
    await findLogin()
    await changeInOtherTab()
    await login(DANA)
    await act(async () => { answerLate(fail(401, 8)) })
    expect(screen.getByRole('heading', { name: /שלום/ })).toBeInTheDocument()
  })
})

describe('double submit', () => {
  it('ten rapid clicks and Enter presses send one request', async () => {
    let answer
    const server = mockServer({ '/auth/login': () => new Promise((resolve) => { answer = resolve }) })
    renderApp('/login')
    await findLogin()
    fillLogin()
    const button = loginButton()
    act(() => {
      for (let i = 0; i < 10; i += 1) {
        button.click()
        fireEvent.submit(button.closest('form'))
      }
    })
    await act(async () => {})
    expect(callsTo(server, '/auth/login')).toHaveLength(1)
    answer(ok({ user: USER }))
    await findDashboard()
    expect(callsTo(server, '/auth/login')).toHaveLength(1)
  })
})

describe('keyboard and field attributes', () => {
  it('logs in with Enter only', async () => {
    mockAccountServer(twoAccounts())
    const { user } = renderApp('/login')
    await findLogin()
    screen.getByLabelText('אימייל').focus()
    await user.keyboard(`${USER.email}{Tab}${PASSWORD}{Enter}`)
    await findDashboard()
  })

  it.each([
    ['/login', 'אימייל', 'email', 'email'],
    ['/login', 'סיסמה', 'password', 'current-password'],
    ['/register', 'אימייל', 'email', 'email'],
    ['/register', 'סיסמה', 'password', 'new-password'],
    ['/register', 'אימות סיסמה', 'password', 'new-password'],
  ])('%s %s: type %s, autocomplete %s, LTR', async (route, label, type, autocomplete) => {
    mockServer()
    renderApp(route)
    const input = await screen.findByLabelText(label)
    expect(input).toHaveAttribute('type', type)
    expect(input).toHaveAttribute('autocomplete', autocomplete)
    expect(input).toHaveAttribute('dir', 'ltr')
  })
})

describe('reCAPTCHA', () => {
  // The module keeps the loaded script, so the first test here answers it and the rest reuse it.
  async function openWithCaptcha(execute, server = mockServer()) {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'test-key')
    vi.stubGlobal('grecaptcha', { ready: (callback) => callback(), execute: (...args) => googlePromise(execute(...args)) })
    renderApp('/login')
    await findLogin()
    await act(async () => {}) // The page adds the script in an effect, which may not have run yet.
    document.querySelector('script[src*="recaptcha"]')?.onload()
    fillLogin()
    return server
  }

  it('sends a new token on every attempt, and never a client-side verdict', async () => {
    let count = 0
    const server = await openWithCaptcha(async () => `token-${++count}`, mockServer({ '/auth/login': () => fail(401, 5) }))
    for (const attempt of [1, 2]) {
      fireEvent.click(loginButton())
      await waitFor(() => expect(callsTo(server, '/auth/login')).toHaveLength(attempt))
      await waitFor(() => expect(loginButton()).toBeEnabled())
    }
    const bodies = callsTo(server, '/auth/login').map(bodyOf)
    expect(bodies.map((body) => body.captchaToken)).toEqual(['token-1', 'token-2'])
    for (const body of bodies) expect(Object.keys(body).sort()).toEqual(['captchaToken', 'email', 'password'])
  })

  it.each([
    ['rejects', () => Promise.reject(null)],
    ['returns no token', async () => ''],
    ['throws', () => { throw new Error('Invalid site key') }],
  ])('Google %s: a clear message, no request, and a retry that works', async (_, broken) => {
    let isBroken = true
    const server = await openWithCaptcha(() => (isBroken ? broken() : Promise.resolve('token')))
    fireEvent.click(loginButton())
    expect((await screen.findByRole('alert')).textContent).toBe(CAPTCHA_FAILED)
    expect(callsTo(server, '/auth/login')).toHaveLength(0)
    isBroken = false
    fireEvent.click(loginButton())
    await findDashboard()
  })

  it('Google never answers: the button is released after the timeout', async () => {
    const server = await openWithCaptcha(() => new Promise(() => {}))
    vi.useFakeTimers()
    try {
      fireEvent.click(loginButton())
      await act(async () => { await vi.advanceTimersByTimeAsync(9000) })
      expect(screen.getByRole('button', { name: 'מתחברים…' })).toBeDisabled()
      await act(async () => { await vi.advanceTimersByTimeAsync(1500) })
      expect(screen.getByRole('alert').textContent).toBe(CAPTCHA_FAILED)
      expect(loginButton()).toBeEnabled()
      expect(callsTo(server, '/auth/login')).toHaveLength(0)
    } finally {
      vi.useRealTimers()
    }
  })
})
