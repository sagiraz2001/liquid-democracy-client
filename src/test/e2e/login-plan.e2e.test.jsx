// The login test plan. Every test starts with the case ID (FE-01 to FE-24) from the plan.
// FE-05 and FE-24 also need real layout, so their pixel checks are done in a real browser.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PASSWORD, USER, bodyOf, callsTo, fail, googlePromise, mockAccountServer, mockServer, ok } from '../helpers.jsx'

const INVALID_CREDENTIALS = 'אימייל או סיסמה שגויים.'
const CAPTCHA_FAILED = 'אימות האבטחה (reCAPTCHA) נכשל, נא לנסות שוב.'
const INTERNAL = 'שגיאת שרת בלתי צפויה, נא לנסות שוב.'
const TOO_MANY = 'בוצעו יותר מדי ניסיונות כושלים — נא להמתין דקה ולנסות שוב.'
const DANA = { password: PASSWORD, user: USER }
const OMER = { password: 'Omer#Pass99', user: { id: 2, email: 'omer@airflow.co.il', fullName: 'עומר כהן', department: null } }
const twoAccounts = () => ({ [USER.email]: DANA, [OMER.user.email]: OMER })

const emailField = () => screen.getByLabelText('אימייל')
const passwordField = () => screen.getByLabelText('סיסמה')
const loginButton = () => screen.getByRole('button', { name: 'התחברות' })
const errorIcon = (input) => within(input.parentElement).queryByRole('img', { name: 'שגיאה' })
const findLogin = () => screen.findByRole('heading', { name: 'כניסה למערכת' })
const findDashboard = (name = USER.fullName) => screen.findByRole('heading', { name: `שלום, ${name}` })
const path = () => screen.getByTestId('location').textContent
const wait = (ms) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)) })

// Our modules are loaded again for each test, because the reCAPTCHA script is kept per page load.
let renderApp
let consoleError
beforeEach(async () => {
  vi.resetModules()
  renderApp = (await import('../helpers.jsx')).renderApp
  consoleError = vi.spyOn(console, 'error')
})
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled() // No React warnings or crashes in any case
  consoleError.mockRestore()
  expect(localStorage.length + sessionStorage.length).toBe(0)
  document.querySelectorAll('script[src*="recaptcha"]').forEach((script) => script.remove())
})

async function openLogin(server, route = '/login') {
  const app = renderApp(route)
  await findLogin()
  return { server, ...app }
}

function submitLogin(email, password) {
  fireEvent.change(emailField(), { target: { value: email } })
  fireEvent.change(passwordField(), { target: { value: password } })
  fireEvent.click(loginButton())
}

async function login(account) {
  submitLogin(account.user.email, account.password)
  await findDashboard(account.user.fullName)
}

async function expectBlocked(server, invalidInputs) {
  await act(async () => {}) // A request would start only after the reCAPTCHA step.
  for (const input of [emailField(), passwordField()]) {
    const isInvalid = invalidInputs.includes(input)
    expect(input).toHaveAttribute('aria-invalid', String(isInvalid))
    if (isInvalid) {
      expect(errorIcon(input)).toBeInTheDocument()
      expect(input).toHaveAccessibleDescription(/[א-ת]/)
    } else {
      expect(errorIcon(input)).not.toBeInTheDocument()
    }
  }
  expect(invalidInputs[0]).toHaveFocus()
  expect(server).toHaveBeenCalledTimes(1) // Only /auth/me on page load
}

async function changeInOtherTab() {
  const otherTab = new BroadcastChannel('airflow-auth')
  otherTab.postMessage('session-changed')
  await wait(50)
  otherTab.close()
}

describe('A. Validation and input', () => {
  it('FE-01 empty submit', async () => {
    const { server } = await openLogin(mockServer())
    fireEvent.click(loginButton())
    await expectBlocked(server, [emailField(), passwordField()])
  })

  it.each(['abc', 'abc@', '@domain.com', 'a b@c.com', 'test@domain', 'דנה@חברה.co.il', 'dana@חברה.co.il', '   '])(
    'FE-02 email %j with a valid password', async (email) => {
      const { server } = await openLogin(mockServer())
      submitLogin(email, PASSWORD)
      await expectBlocked(server, [emailField()])
    },
  )

  it.each([USER.email, 'Sagi.Raz@gmail.com'].flatMap((email) => (
    [['empty', ''], ['spaces', '    '], ['Hebrew', 'סיסמהA!1'], ['129 characters', 'A'.repeat(129)]].map(([name, password]) => [email, name, password])
  )))('FE-03 %s with password: %s', async (email, _, password) => {
    const { server } = await openLogin(mockServer())
    submitLogin(email, password)
    await expectBlocked(server, [passwordField()])
  })

  it.each(['123', "' OR 1=1--"])('FE-04 the weak password %j goes to the server, with a generic 401', async (password) => {
    const { server } = mockAccountServer(twoAccounts())
    await openLogin(server)
    submitLogin(USER.email, password)
    expect((await screen.findByRole('alert')).textContent).toBe(INVALID_CREDENTIALS)
    expect(bodyOf(callsTo(server, '/auth/login')[0]).password).toBe(password)
  })

  it('FE-05 a fixed field loses its error, in the same reserved line', async () => {
    await openLogin(mockServer())
    const slots = [emailField(), passwordField()].map((input) => input.parentElement.parentElement.lastElementChild)
    fireEvent.click(loginButton())
    for (const slot of slots) expect(slot).toHaveTextContent(/נא להזין/)
    fireEvent.change(emailField(), { target: { value: USER.email } })
    expect(emailField()).toHaveAttribute('aria-invalid', 'false')
    await waitFor(() => expect(slots[0]).toBeEmptyDOMElement())
    expect(slots[1]).toHaveTextContent(/נא להזין/) // The other error stays.
    fireEvent.change(passwordField(), { target: { value: PASSWORD } })
    await waitFor(() => expect(slots[1]).toBeEmptyDOMElement())
    for (const slot of slots) {
      expect(slot).toBeInTheDocument()
      expect(slot.className).toMatch(/min-h-/)
    }
  })

  it('FE-06 the eye button changes only the type, and the HTML never holds the password', async () => {
    const { user } = await openLogin(mockServer())
    await user.type(passwordField(), PASSWORD)
    for (const [button, type] of [['הצגת סיסמה', 'text'], ['הסתרת סיסמה', 'password'], ['הצגת סיסמה', 'text']]) {
      await user.click(screen.getByRole('button', { name: button }))
      expect(passwordField()).toHaveAttribute('type', type)
      expect(passwordField()).toHaveValue(PASSWORD)
      expect(passwordField()).not.toHaveAttribute('value')
      expect(document.documentElement.outerHTML).not.toContain(PASSWORD)
    }
  })

  it('FE-07 attributes, Tab order and a keyboard-only login', async () => {
    const { server } = mockAccountServer(twoAccounts())
    const { user } = await openLogin(server)
    for (const [input, autocomplete] of [[emailField(), 'email'], [passwordField(), 'current-password']]) {
      expect(input).toHaveAttribute('dir', 'ltr')
      expect(input).toHaveAttribute('autocomplete', autocomplete)
    }
    emailField().focus()
    await user.keyboard(USER.email)
    await user.tab()
    expect(passwordField()).toHaveFocus()
    await user.keyboard(PASSWORD)
    await user.tab()
    expect(screen.getByRole('button', { name: 'הצגת סיסמה' })).toHaveFocus()
    await user.tab()
    expect(loginButton()).toHaveFocus()
    await user.tab({ shift: true })
    await user.tab({ shift: true })
    expect(passwordField()).toHaveFocus()
    await user.keyboard('{Enter}')
    await findDashboard()
  })
})

describe('B. reCAPTCHA', () => {
  const script = () => document.querySelector('script[src*="recaptcha/api.js"]')

  /** `execute` is a plain function that returns a Promise; Google's thenable is added here. */
  async function openWithCaptcha(execute, server = mockServer()) {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'test-key')
    vi.stubGlobal('grecaptcha', { ready: (callback) => callback(), execute: (...args) => googlePromise(execute(...args)) })
    await openLogin(server)
    await waitFor(() => expect(script()).not.toBeNull())
    script().onload()
    return server
  }

  it('FE-08 an object with then() only: the token reaches POST /auth/login', async () => {
    const thenable = googlePromise(Promise.resolve('real-token'))
    expect([typeof thenable.then, typeof thenable.finally, typeof thenable.catch]).toEqual(['function', 'undefined', 'undefined'])
    const server = await openWithCaptcha(async () => 'real-token')
    submitLogin(USER.email, PASSWORD)
    await findDashboard()
    expect(bodyOf(callsTo(server, '/auth/login')[0]).captchaToken).toBe('real-token')
  })

  it('FE-09 no answer: released at 10 seconds, and the retry works at once', async () => {
    let isSilent = true
    const server = await openWithCaptcha(() => (isSilent ? new Promise(() => {}) : Promise.resolve('token')))
    vi.useFakeTimers()
    try {
      submitLogin(USER.email, PASSWORD)
      await act(async () => { await vi.advanceTimersByTimeAsync(9900) })
      expect(screen.getByRole('button', { name: 'מתחברים…' })).toBeDisabled()
      await act(async () => { await vi.advanceTimersByTimeAsync(200) })
      expect(screen.getByRole('alert').textContent).toBe(CAPTCHA_FAILED)
      expect(loginButton()).toBeEnabled()
    } finally {
      vi.useRealTimers()
    }
    expect(callsTo(server, '/auth/login')).toHaveLength(0)
    isSilent = false
    fireEvent.click(loginButton())
    await findDashboard()
  })

  it.each([['empty', ''], ['whitespace', '   '], ['null', null], ['undefined', undefined]])(
    'FE-10 a token that is %s is not sent', async (_, token) => {
      const server = await openWithCaptcha(async () => token)
      submitLogin(USER.email, PASSWORD)
      expect((await screen.findByRole('alert')).textContent).toBe(CAPTCHA_FAILED)
      expect(callsTo(server, '/auth/login')).toHaveLength(0)
      expect(loginButton()).toBeEnabled()
    },
  )

  it.each([
    ['the script is blocked', () => script().onerror()],
    ['the script is replaced by an empty one', () => script().onload()],
  ])('FE-10 %s: an error at once, and a retry loads it again', async (_, breakScript) => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'test-key')
    vi.stubGlobal('grecaptcha', undefined)
    const { server } = await openLogin(mockServer())
    submitLogin(USER.email, PASSWORD)
    await act(async () => { breakScript() })
    expect((await screen.findByRole('alert', {}, { timeout: 1000 })).textContent).toBe(CAPTCHA_FAILED)
    expect(callsTo(server, '/auth/login')).toHaveLength(0)
    expect(loginButton()).toBeEnabled()

    vi.stubGlobal('grecaptcha', { ready: (callback) => callback(), execute: () => googlePromise(Promise.resolve('token')) })
    fireEvent.click(loginButton())
    await act(async () => { script().onload() })
    await findDashboard()
  })

  it('FE-11 the server rejects the token: the retry sends a new one and succeeds', async () => {
    let count = 0
    const server = mockServer({
      '/auth/login': () => (callsTo(server, '/auth/login').length === 1 ? fail(403, 6) : ok({ user: USER })),
    })
    await openWithCaptcha(async () => `token-${++count}`, server)
    submitLogin(USER.email, PASSWORD)
    expect((await screen.findByRole('alert')).textContent).toBe(CAPTCHA_FAILED)
    fireEvent.click(loginButton())
    await findDashboard()
    expect(callsTo(server, '/auth/login').map((call) => bodyOf(call).captchaToken)).toEqual(['token-1', 'token-2'])
  })
})

describe('C. Session', () => {
  it('FE-12 100 focus, blur and visibility events of a guest: one /auth/me', async () => {
    const { server } = await openLogin(mockServer())
    act(() => {
      for (let i = 0; i < 100; i += 1) {
        window.dispatchEvent(new Event('blur'))
        window.dispatchEvent(new Event('focus'))
        document.dispatchEvent(new Event('visibilitychange'))
      }
    })
    await wait(300)
    expect(callsTo(server, '/auth/me')).toHaveLength(1)
  })

  it('FE-13 unknown email and wrong password look exactly the same', async () => {
    const { server } = mockAccountServer(twoAccounts())
    await openLogin(server)
    const screens = []
    for (const [email, password] of [['nobody@airflow.co.il', PASSWORD], [USER.email, 'Wrong@Pass1']]) {
      submitLogin(email, password)
      await waitFor(() => expect(callsTo(server, '/auth/login')).toHaveLength(screens.length + 1))
      expect((await screen.findByRole('alert')).textContent).toBe(INVALID_CREDENTIALS)
      await waitFor(() => expect(loginButton()).toBeEnabled())
      // Everything except the email the user typed and the current animation frame
      screens.push(document.querySelector('form').innerHTML.replace(`value="${email}"`, '').replace(/ style="[^"]*"/g, ''))
    }
    expect(screens[0]).toBe(screens[1])
    submitLogin(USER.email, PASSWORD)
    await findDashboard()
  })

  it('FE-14 login, F5, logout, and Back to an old dashboard entry', async () => {
    const { server } = mockAccountServer(twoAccounts())
    const App = (await import('../../App.jsx')).default
    const open = () => render(<BrowserRouter><App /></BrowserRouter>)
    window.history.pushState(null, '', '/') // An old entry of the protected page
    window.history.pushState(null, '', '/login')
    const first = open()
    await findLogin()
    await login(OMER) // Not Dana: that email is also the example inside the field.
    first.unmount()
    open() // F5
    await findDashboard(OMER.user.fullName)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'התנתקות' }))
    await findLogin()
    expect(window.location.pathname).toBe('/login')

    act(() => window.history.back())
    await waitFor(() => expect(window.location.pathname).toBe('/login'))
    await wait(100)
    for (const secret of [OMER.user.fullName, OMER.user.email]) expect(document.documentElement.outerHTML).not.toContain(secret)
    expect(await findLogin()).toBeInTheDocument()
    expect(callsTo(server, '/auth/me')).toHaveLength(2) // One per page load
  })

  it('FE-15 the first /auth/me answers 401 only after another tab logged in', async () => {
    let answerFirst
    let calls = 0
    mockServer({ '/auth/me': () => (++calls === 1 ? new Promise((resolve) => { answerFirst = resolve }) : ok({ user: USER })) })
    renderApp('/login')
    await changeInOtherTab()
    await act(async () => { answerFirst(fail(401, 8)) })
    await findDashboard()
  })

  it('FE-15 two checks that answer in the wrong order: the newer one wins', async () => {
    const answers = []
    mockServer({ '/auth/me': () => (answers.push(null) === 1 ? fail(401, 8) : new Promise((resolve) => { answers[answers.length - 1] = resolve })) })
    await openLogin()
    await changeInOtherTab()
    await changeInOtherTab()
    await act(async () => { answers[2](ok({ user: OMER.user })) })
    await findDashboard(OMER.user.fullName)
    await act(async () => { answers[1](ok({ user: USER })) })
    expect(screen.getByRole('heading', { name: /עומר כהן/ })).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(USER.fullName)
  })

  it('FE-15 a 401 that arrives after a login in this tab', async () => {
    let answerLate
    let calls = 0
    mockServer({ '/auth/me': () => (++calls === 1 ? fail(401, 8) : new Promise((resolve) => { answerLate = resolve })) })
    await openLogin()
    await changeInOtherTab()
    await login(DANA)
    await act(async () => { answerLate(fail(401, 8)) })
    expect(screen.getByRole('heading', { name: /שלום/ })).toBeInTheDocument()
  })

  it.each([
    ['logs out', null, () => findLogin()],
    ['switches to user B', OMER.user.email, () => findDashboard(OMER.user.fullName)],
  ])('FE-16 the other tab %s: this tab follows and closes the dialog', async (_, session, findNext) => {
    const { server, setSession } = mockAccountServer(twoAccounts())
    const { user } = await openLogin(server)
    await login(DANA)
    await user.click(screen.getByRole('button', { name: /^דנה לוי/ }))
    await screen.findByRole('dialog')
    setSession(session)
    await changeInOtherTab()
    await findNext()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(USER.fullName)
    await waitFor(() => expect(document.body.style.pointerEvents).not.toBe('none')) // The page is usable again.
  })

  it('FE-17 an expired session: one redirect and no loop', async () => {
    const { server, setSession } = mockAccountServer(twoAccounts())
    await openLogin(server)
    await login(DANA)
    setSession(null)
    const visitedBefore = (await import('../helpers.jsx')).visitedPaths
    visitedBefore.length = 0
    const before = callsTo(server, '/auth/me').length
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    await findLogin()
    await wait(300)
    expect(callsTo(server, '/auth/me')).toHaveLength(before + 1)
    expect(visitedBefore.filter((visited, i) => visited !== visitedBefore[i - 1]).filter((visited) => visited === '/login')).toHaveLength(1)
    expect(document.body).not.toHaveTextContent(USER.fullName)
  })
})

describe('D. Failures and double submit', () => {
  it('FE-18 10 clicks and 10 Enter presses during a login: one request', async () => {
    let answer
    const { server, user } = await openLogin(mockServer({ '/auth/login': () => new Promise((resolve) => { answer = resolve }) }))
    submitLogin(USER.email, PASSWORD)
    const button = screen.getByRole('button', { name: 'מתחברים…' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    passwordField().focus()
    for (let i = 0; i < 10; i += 1) {
      fireEvent.click(button)
      await user.keyboard('{Enter}')
      fireEvent.submit(button.closest('form')) // Also without the disabled button in the way
    }
    expect(callsTo(server, '/auth/login')).toHaveLength(1)
    answer(ok({ user: USER }))
    await findDashboard()
    expect(callsTo(server, '/auth/login')).toHaveLength(1)
  })

  it.each([
    ['400', () => fail(400, 3), INVALID_CREDENTIALS],
    ['401', () => fail(401, 5), INVALID_CREDENTIALS],
    ['403', () => fail(403, 6), CAPTCHA_FAILED],
    ['429 JSON', () => fail(429, 7), TOO_MANY],
    ['429 plain text', () => new Response('Too Many Requests', { status: 429 }), TOO_MANY],
    ['429 empty', () => new Response(null, { status: 429 }), TOO_MANY],
    ['500 with a stack trace', () => new Response('org.hibernate.SQLGrammarException at com.college', { status: 500 }), INTERNAL],
    ['500 database', () => fail(500, 1), 'השירות אינו זמין כרגע, נא לנסות שוב בעוד רגע.'],
    ['offline', () => { throw new TypeError('Failed to fetch') }, 'אין חיבור לשרת. נא לבדוק שהשרת פועל ולנסות שוב.'],
    ['FE-20 200 without a user', () => ok(), INTERNAL],
    ['FE-20 200 with user: null', () => ok({ user: null }), INTERNAL],
    ['FE-20 200 with an empty body', () => new Response('', { status: 200 }), INTERNAL],
    ['FE-20 200 with an HTML page', () => new Response('<html></html>', { status: 200 }), INTERNAL],
  ])('FE-19 %s', async (_, answer, message) => {
    let isBroken = true
    await openLogin(mockServer({ '/auth/login': () => (isBroken ? answer() : ok({ user: USER })) }))
    submitLogin(USER.email, PASSWORD)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(message)
    expect(alert.textContent).not.toMatch(/SQL|Exception|fetch|מסד נתונים|סכמ/)
    expect(path()).toBe('/login')
    expect(loginButton()).toBeEnabled()
    isBroken = false
    fireEvent.click(loginButton())
    await findDashboard()
  })
})

describe('E. Security and screens', () => {
  it('FE-24 switching screens keeps the brand, the panel and one full reCAPTCHA notice', async () => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'test-key')
    const { user } = await openLogin(mockServer())
    const panel = screen.getByRole('complementary')
    for (const [tab, heading] of [['הרשמה', 'יצירת חשבון'], ['התחברות', 'כניסה למערכת']]) {
      await user.click(screen.getByRole('link', { name: tab }))
      await screen.findByRole('heading', { name: heading })
      expect(screen.getByRole('complementary')).toBe(panel)
      expect(screen.getAllByText('AirFlow Relay').length).toBeGreaterThan(0)
      expect(screen.getAllByText('מערכת ההצבעות של עובדי AirFlow').length).toBeGreaterThan(0)
      expect(within(screen.getByText(/מוגן ע״י Google reCAPTCHA/)).getAllByRole('link')).toHaveLength(2)
    }
  })
})
