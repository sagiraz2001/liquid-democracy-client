import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PASSWORD, USER, bodyOf, callsTo, fail, googlePromise, mockServer, ok, renderApp } from './helpers.jsx'

async function fillLogin(user) {
  await user.type(await screen.findByLabelText('אימייל'), USER.email)
  await user.type(screen.getByLabelText('סיסמה'), PASSWORD)
  return screen.getByRole('button', { name: 'התחברות' })
}

async function fillRegister(user) {
  await user.type(await screen.findByLabelText('שם מלא'), ` ${USER.fullName} `)
  await user.type(screen.getByLabelText('אימייל'), USER.email)
  await user.type(screen.getByLabelText(/^סיסמה/), PASSWORD)
  await user.type(screen.getByLabelText('אימות סיסמה'), PASSWORD)
  return screen.getByRole('button', { name: 'יצירת חשבון' })
}

async function chooseDepartment(user, name) {
  await user.click(screen.getByRole('button', { name: /^מחלקה/ }))
  await user.click(await screen.findByRole('option', { name }))
}

describe('login form', () => {
  it('sends exactly the contract fields, with an empty captchaToken in fallback mode', async () => {
    const server = mockServer()
    const { user } = renderApp('/login')
    await user.click(await fillLogin(user))
    await screen.findByRole('heading', { name: /שלום/ })
    expect(bodyOf(callsTo(server, '/auth/login')[0])).toEqual({ email: USER.email, password: PASSWORD, captchaToken: '' })
    expect(screen.queryByText(/מוגן ע״י Google/)).not.toBeInTheDocument()
  })

  it('sends one request on a double click and shows a busy button', async () => {
    let answerLogin
    const server = mockServer({ '/auth/login': () => new Promise((resolve) => { answerLogin = resolve }) })
    const { user } = renderApp('/login')
    const button = await fillLogin(user)
    const form = button.closest('form')
    await user.dblClick(button)
    fireEvent.submit(form) // Enter in a field does not go through the disabled button.

    expect(callsTo(server, '/auth/login')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'מתחברים…' })).toBeDisabled()
    answerLogin(ok({ user: USER }))
    await screen.findByRole('heading', { name: /שלום/ })
  })

  it.each([
    [400, 3, 'אימייל או סיסמה שגויים.'], // The server's answer to a password under 8 characters
    [401, 5, 'אימייל או סיסמה שגויים.'],
    [403, 6, 'אימות האבטחה (reCAPTCHA) נכשל, נא לנסות שוב.'],
    [429, 7, 'בוצעו יותר מדי ניסיונות כושלים — נא להמתין דקה ולנסות שוב.'],
  ])('shows the Hebrew message for HTTP %i with code %i and allows a retry', async (status, code, message) => {
    mockServer({ '/auth/login': () => fail(status, code) })
    const { user } = renderApp('/login')
    await user.click(await fillLogin(user))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('button', { name: 'התחברות' })).toBeEnabled()
  })

  it('validates before sending and focuses the first invalid field', async () => {
    const server = mockServer()
    const { user } = renderApp('/login')
    await screen.findByLabelText('אימייל')
    await user.click(screen.getByRole('button', { name: 'התחברות' }))
    expect(screen.getByLabelText('אימייל')).toHaveFocus()
    expect(screen.getByLabelText('אימייל')).toHaveAccessibleDescription('נא להזין כתובת אימייל.')
    expect(callsTo(server, '/auth/login')).toHaveLength(0)
  })

  it('shows and hides the password', async () => {
    mockServer()
    const { user } = renderApp('/login')
    const password = await screen.findByLabelText('סיסמה')
    await user.click(screen.getByRole('button', { name: 'הצגת סיסמה' }))
    expect(password).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'הסתרת סיסמה' }))
    expect(password).toHaveAttribute('type', 'password')
  })
})

describe('register form', () => {
  it('reveals a text field for "אחר" and sends its trimmed value', async () => {
    const server = mockServer()
    const { user } = renderApp('/register')
    const submit = await fillRegister(user)
    expect(screen.queryByLabelText(/ציינו את שם המחלקה/)).not.toBeInTheDocument()

    await chooseDepartment(user, 'אחר')
    await user.type(await screen.findByLabelText(/ציינו את שם המחלקה/), '  מטבח מטוסים  ')
    await user.click(submit)
    await screen.findByRole('heading', { name: /שלום/ })
    expect(bodyOf(callsTo(server, '/auth/register')[0])).toEqual({
      email: USER.email, password: PASSWORD, fullName: USER.fullName, department: 'מטבח מטוסים', captchaToken: '',
    })
  })

  it('supports choosing a department with the keyboard only', async () => {
    mockServer()
    const { user } = renderApp('/register')
    const trigger = await screen.findByRole('button', { name: /^מחלקה/ })
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    await waitFor(() => expect(screen.getByRole('listbox')).toHaveFocus())
    await user.keyboard('{ArrowDown}{Enter}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    expect(trigger).toHaveTextContent('תפעול קרקע ולוגיסטיקה')
    expect(trigger).toHaveFocus()
  })

  it('shows the duplicate email message (code 4)', async () => {
    mockServer({ '/auth/register': () => fail(409, 4) })
    const { user } = renderApp('/register')
    await user.click(await fillRegister(user))
    expect(await screen.findByRole('alert')).toHaveTextContent('כתובת האימייל כבר רשומה במערכת.')
  })

  it('blocks passwords that do not match', async () => {
    const server = mockServer()
    const { user } = renderApp('/register')
    const submit = await fillRegister(user)
    await user.type(screen.getByLabelText('אימות סיסמה'), 'x')
    await user.click(submit)
    expect(await screen.findByText('הסיסמאות אינן זהות.')).toBeInTheDocument()
    expect(callsTo(server, '/auth/register')).toHaveLength(0)
  })
})

describe('forms with an active reCAPTCHA key', () => {
  afterEach(() => document.querySelectorAll('script[src*="recaptcha"]').forEach((script) => script.remove()))

  it.each([
    ['/login', 'login', fillLogin],
    ['/register', 'register', fillRegister],
  ])('%s sends the token for its own action', async (path, action, fill) => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'test-key')
    const execute = vi.fn(() => googlePromise(Promise.resolve('one-time-token')))
    vi.stubGlobal('grecaptcha', { ready: (callback) => callback(), execute })
    const server = mockServer()
    const { user } = renderApp(path)
    const submit = await fill(user)
    expect(screen.getByText(/מוגן ע״י Google reCAPTCHA/)).toBeInTheDocument()

    // Null for the second case: the module keeps the script it already loaded.
    document.querySelector('script[src*="recaptcha"]')?.onload()
    await user.click(submit)
    await screen.findByRole('heading', { name: /שלום/ })
    expect(execute).toHaveBeenCalledExactlyOnceWith('test-key', { action })
    expect(bodyOf(callsTo(server, `/auth/${action}`)[0]).captchaToken).toBe('one-time-token')
  })
})

describe('dashboard', () => {
  it('opens and closes the Crew Pass, and returns focus', async () => {
    mockServer({ '/auth/me': () => ok({ user: USER }) })
    const { user } = renderApp('/')
    const trigger = await screen.findByRole('button', { name: /^דנה לוי/ })
    await user.click(trigger)

    const dialog = await screen.findByRole('dialog', { name: 'כרטיס איש צוות' })
    expect(within(dialog).getByText(USER.email)).toBeInTheDocument()
    expect(within(dialog).getByText(USER.department)).toBeInTheDocument()
    expect(within(dialog).getByText('קהילת עובדי AirFlow')).toBeInTheDocument()
    expect(within(dialog).getByText('מחובר ומאובטח')).toBeInTheDocument()
    expect(dialog).not.toHaveTextContent(/HttpOnly/i)

    await user.click(within(dialog).getByRole('button', { name: 'סגירה' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()

    await user.click(trigger)
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('shows the team, and an error with a retry when loading fails', async () => {
    let isBroken = true
    mockServer({
      '/auth/me': () => ok({ user: USER }),
      '/get-system-info': () => (isBroken ? fail(200, 1) : ok({ teamName: 'sagi_noa_team' })),
    })
    const { user } = renderApp('/')
    expect(await screen.findByRole('alert')).toHaveTextContent('השירות אינו זמין כרגע')
    isBroken = false
    await user.click(screen.getByRole('button', { name: 'טעינת הצוות מחדש' }))
    expect(await screen.findByText('sagi_noa_team')).toBeInTheDocument()
    expect(screen.getByText('Sagi Raz, Noa Attali')).toBeInTheDocument()
  })
})
