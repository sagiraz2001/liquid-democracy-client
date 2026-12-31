// QA suite: whole user journeys through the real app, against a fake server that remembers its
// session like the real HttpOnly cookie. jsdom has no layout, so sizes and scrollbars are checked
// here only through structure; pixel checks are done in a real browser.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PASSWORD, USER, bodyOf, callsTo, fail, mockServer, ok, renderApp } from '../helpers.jsx'

const INSTRUCTION = 'רחפו או הקישו על נקודה כדי לעקוב אחר מסלול הקול'
const MATCH = 'הסיסמאות תואמות'
const LABELS = {
  fullName: 'שם מלא', email: 'אימייל', customDepartment: 'ציינו את שם המחלקה', password: 'סיסמה', confirmPassword: 'אימות סיסמה',
}
const VALID_FORM = { fullName: USER.fullName, email: USER.email, password: PASSWORD, confirmPassword: PASSWORD }

const field = (name) => screen.getByLabelText(LABELS[name])
const setValue = (name, value) => fireEvent.change(field(name), { target: { value } })
const errorIcon = (name) => within(field(name).parentElement).queryByRole('img', { name: 'שגיאה' })
const registerButton = () => screen.getByRole('button', { name: 'יצירת חשבון' })
const loginButton = () => screen.getByRole('button', { name: 'התחברות' })
const findDashboard = () => screen.findByRole('heading', { name: `שלום, ${USER.fullName}` })
const path = () => screen.getByTestId('location').textContent

/** Like the HttpOnly cookie: the session lives on the server side, where the page cannot read it. */
function mockSessionServer(overrides) {
  let hasSession = false
  const start = () => {
    hasSession = true
    return ok({ user: USER })
  }
  return mockServer({
    '/auth/me': () => (hasSession ? ok({ user: USER }) : fail(401, 8)),
    '/auth/login': start,
    '/auth/register': start,
    '/auth/logout': () => {
      hasSession = false
      return ok()
    },
    ...overrides,
  })
}

async function open(route, server = mockSessionServer()) {
  const app = renderApp(route)
  await screen.findByLabelText(LABELS.email)
  return { server, ...app }
}

function fill(values) {
  for (const [name, value] of Object.entries(values)) setValue(name, value)
}

async function chooseDepartment(name) {
  fireEvent.click(screen.getByRole('button', { name: /^מחלקה/ }))
  fireEvent.click(await screen.findByRole('option', { name }))
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
}

/** Exactly these fields are marked, the first has the focus, and nothing at all was sent. */
async function expectBlocked(server, invalidFields) {
  await act(async () => {}) // A request would start only after the reCAPTCHA step, so let it happen.
  for (const name of Object.keys(LABELS)) {
    if (!screen.queryByLabelText(LABELS[name])) continue
    const isInvalid = invalidFields.includes(name)
    expect(field(name), name).toHaveAttribute('aria-invalid', String(isInvalid))
    if (isInvalid) expect(errorIcon(name), name).toBeInTheDocument()
    else expect(errorIcon(name), name).not.toBeInTheDocument()
  }
  expect(field(invalidFields[0])).toHaveFocus()
  expect(server.mock.calls.map(([url]) => new URL(url).pathname)).toEqual(['/auth/me']) // Only the page load
}

let setItem
beforeEach(() => {
  setItem = vi.spyOn(Storage.prototype, 'setItem')
})
afterEach(() => {
  // Holds for every journey in this file.
  expect(setItem).not.toHaveBeenCalled()
  expect(localStorage.length + sessionStorage.length).toBe(0)
  setItem.mockRestore()
  document.querySelectorAll('script[src*="recaptcha"]').forEach((script) => script.remove())
})

describe('session journeys', () => {
  it.each([
    ['login', '/login', { email: USER.email, password: PASSWORD }, loginButton],
    ['registration', '/register', VALID_FORM, registerButton],
  ])('%s, F5, logout, F5', async (_, route, values, button) => {
    const { server, user, unmount } = await open(route)
    fill(values)
    await user.click(button())
    await findDashboard()
    expect(path()).toBe('/')
    unmount()

    // F5: a new page load that knows nothing except what the server remembers.
    const reloaded = renderApp('/')
    expect(screen.getByText('טוענים את AirFlow Relay…')).toBeInTheDocument()
    expect(screen.queryByLabelText(LABELS.email)).not.toBeInTheDocument()
    await findDashboard()

    await reloaded.user.click(screen.getByRole('button', { name: 'התנתקות' }))
    await screen.findByRole('heading', { name: 'כניסה למערכת' })
    expect(path()).toMatch(/^\/login/)
    reloaded.unmount()

    renderApp('/')
    await screen.findByRole('heading', { name: 'כניסה למערכת' })
    for (const [url, options] of server.mock.calls) expect(options.credentials, url).toBe('include')
  })

  it('keeps a logged-in user out of the guest pages', async () => {
    mockServer({ '/auth/me': () => ok({ user: USER }) })
    renderApp('/register')
    await findDashboard()
    expect(path()).toBe('/')
  })

  it.each([
    ['/login', '/auth/login', { email: USER.email, password: PASSWORD }, loginButton, 'מתחברים…'],
    ['/register', '/auth/register', VALID_FORM, registerButton, 'יוצרים חשבון…'],
  ])('%s sends one request however many times it is submitted', async (route, endpoint, values, button, busyLabel) => {
    let answer
    const server = mockSessionServer({ [endpoint]: () => new Promise((resolve) => { answer = resolve }) })
    const { user } = await open(route, server)
    fill(values)
    const form = button().closest('form')
    await user.dblClick(button())
    fireEvent.submit(form)

    const busy = screen.getByRole('button', { name: busyLabel })
    expect(busy).toBeDisabled()
    expect(busy).toHaveAttribute('aria-busy', 'true')
    expect(callsTo(server, endpoint)).toHaveLength(1)
    answer(ok({ user: USER }))
    await findDashboard()
    // Counted again at the end: a second request would start only after the reCAPTCHA step.
    expect(callsTo(server, endpoint)).toHaveLength(1)
  })

  it('shows a server error, keeps the typed values and allows a retry', async () => {
    let isTaken = true
    const server = mockSessionServer({ '/auth/register': () => (isTaken ? fail(409, 4) : ok({ user: USER })) })
    const { user } = await open('/register', server)
    fill(VALID_FORM)
    await user.click(registerButton())
    expect(await screen.findByRole('alert')).toHaveTextContent('כתובת האימייל כבר רשומה במערכת.')
    expect(field('email')).toHaveValue(USER.email)
    isTaken = false
    await user.click(registerButton())
    await findDashboard()
  })
})

describe('switching between login and register', () => {
  it('changes only the form, and keeps one full reCAPTCHA notice', async () => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'test-key')
    const { server, user } = await open('/login')
    const panel = screen.getByRole('complementary')
    const tabs = screen.getByRole('navigation', { name: 'כניסה למערכת' })

    for (const [tab, heading] of [['הרשמה', 'יצירת חשבון'], ['התחברות', 'כניסה למערכת'], ['הרשמה', 'יצירת חשבון']]) {
      await user.click(within(tabs).getByRole('link', { name: tab }))
      await screen.findByRole('heading', { name: heading })
      expect(document.querySelectorAll('form')).toHaveLength(1)
      expect(screen.getByRole('complementary')).toBe(panel)
      expect(screen.getByRole('navigation', { name: 'כניסה למערכת' })).toBe(tabs)
      const notice = screen.getByText(/מוגן ע״י Google reCAPTCHA/)
      expect(within(notice).getAllByRole('link')).toHaveLength(2)
    }
    expect(server).toHaveBeenCalledTimes(1) // No reload: /auth/me ran once.
  })

  it.each(['/login', '/register'])('%s has no scrolling or clipping box around the form', async (route) => {
    await open(route)
    for (let box = document.querySelector('form'); box !== document.body; box = box.parentElement) {
      expect(box.className).not.toMatch(/overflow-|max-h-|(^|\s)(lg:)?h-dvh/)
    }
  })
})

describe('register matrix: email x password x confirmation', () => {
  const emails = [
    ['valid', USER.email, true],
    ['empty', '', false],
    ['no @', 'dana.airflow.co.il', false],
    ['two @', 'dana@@airflow.co.il', false],
    ['no TLD', 'dana@airflow', false],
    ['space inside', 'da na@airflow.co.il', false],
  ]
  const passwords = [
    ['8 characters', 'Abcdef1!', true],
    ['128 characters', `A!${'a'.repeat(126)}`, true],
    ['empty', '', false],
    ['7 characters', 'Abcdef!', false],
    ['129 characters', `A!${'a'.repeat(127)}`, false],
    ['no uppercase', 'airflow!123', false],
    ['no special', 'AirFlow1234', false],
    ['Hebrew', 'AirFlow!שלום', false],
    ['space', 'Air Flow!1', false],
    ['emoji', 'AirFlow!😀', false],
  ]
  const cases = emails.flatMap(([emailName, email, isEmailValid]) => (
    passwords.flatMap(([passwordName, password, isPasswordValid]) => (
      [true, false].map((isMatching) => ({ emailName, email, isEmailValid, passwordName, password, isPasswordValid, isMatching }))
    ))
  ))

  it('covers 120 combinations', () => expect(cases).toHaveLength(120))

  it.each(cases)('email $emailName, password $passwordName, matching: $isMatching', async (testCase) => {
    const { email, password, isEmailValid, isPasswordValid, isMatching } = testCase
    const { server } = await open('/register')
    const confirmPassword = isMatching ? password : `${password}x`
    fill({ fullName: USER.fullName, email, password, confirmPassword })
    const isConfirmValid = isMatching && confirmPassword !== ''
    expect(screen.queryAllByText(MATCH)).toHaveLength(isConfirmValid ? 1 : 0)
    fireEvent.click(registerButton())

    const invalidFields = [!isEmailValid && 'email', !isPasswordValid && 'password', !isConfirmValid && 'confirmPassword'].filter(Boolean)
    if (invalidFields.length > 0) {
      await expectBlocked(server, invalidFields)
      return
    }
    await findDashboard()
    expect(bodyOf(callsTo(server, '/auth/register')[0])).toEqual({
      fullName: USER.fullName, email, password, department: null, captchaToken: '',
    })
  })
})

describe('stable layout', () => {
  // The slot is the last child of a field. It must exist, with a reserved height, before any message.
  const slot = (name) => field(name).parentElement.parentElement.lastElementChild

  it('keeps the same reserved line under each field for errors and for the match message', async () => {
    const { user } = await open('/register')
    const names = ['fullName', 'email', 'password', 'confirmPassword']
    const slots = names.map(slot)
    for (const box of slots) {
      expect(box.className).toMatch(/min-h-/)
      expect(box).toBeEmptyDOMElement()
    }

    await user.click(registerButton())
    names.forEach((name, i) => {
      expect(slot(name)).toBe(slots[i])
      expect(slots[i]).not.toBeEmptyDOMElement()
    })

    fill(VALID_FORM)
    await waitFor(() => expect(slot('confirmPassword')).toHaveTextContent(MATCH))
    expect(slot('confirmPassword')).toBe(slots[3])
    await waitFor(() => expect(slots[1]).toBeEmptyDOMElement())
  })

  it.each([
    ['/login', { email: USER.email, password: PASSWORD }, loginButton, '/auth/login', fail(401, 5)],
    ['/register', VALID_FORM, registerButton, '/auth/register', fail(409, 4)],
  ])('%s shows a server error below the button, so the button stays in place', async (route, values, button, endpoint, answer) => {
    const { user } = await open(route, mockSessionServer({ [endpoint]: () => answer }))
    fill(values)
    await user.click(button())
    const alert = await screen.findByRole('alert')
    expect(button().compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('field feedback', () => {
  it('an empty registration marks every required field, and not the optional department', async () => {
    const { server, user } = await open('/register')
    await user.click(registerButton())
    await expectBlocked(server, ['fullName', 'email', 'password', 'confirmPassword'])
    expect(screen.getAllByRole('img', { name: 'שגיאה' })).toHaveLength(4)
  })

  it('an empty login marks both fields', async () => {
    const { server, user } = await open('/login')
    await user.click(loginButton())
    await expectBlocked(server, ['email', 'password'])
  })

  it('moves the focus to the next invalid field as fields are fixed', async () => {
    const { server, user } = await open('/register')
    for (const name of ['fullName', 'email', 'password', 'confirmPassword']) {
      await user.click(registerButton())
      expect(field(name)).toHaveFocus()
      setValue(name, VALID_FORM[name])
      await waitFor(() => expect(errorIcon(name)).not.toBeInTheDocument())
    }
    expect(callsTo(server, '/auth/register')).toHaveLength(0)
    await user.click(registerButton())
    await findDashboard()
  })

  it('shows "הסיסמאות תואמות" only while the passwords match', async () => {
    await open('/register')
    expect(screen.queryByText(MATCH)).not.toBeInTheDocument()
    setValue('password', PASSWORD)
    setValue('confirmPassword', PASSWORD.slice(0, -1))
    expect(screen.queryByText(MATCH)).not.toBeInTheDocument()
    setValue('confirmPassword', PASSWORD)
    expect(screen.getByText(MATCH)).toBeInTheDocument()
    expect(field('confirmPassword')).toHaveAccessibleDescription(MATCH)

    fireEvent.blur(field('confirmPassword'))
    setValue('password', `${PASSWORD}!`)
    await waitFor(() => expect(screen.queryByText(MATCH)).not.toBeInTheDocument())
    expect(field('confirmPassword')).toHaveAccessibleDescription('הסיסמאות אינן זהות.')
  })

  it('explains the optional department, and requires a name only for "אחר"', async () => {
    const { server, user } = await open('/register')
    const department = screen.getByRole('button', { name: /^מחלקה \(לא חובה\)/ })
    expect(department).toHaveAccessibleDescription('לזיהוי המחלקה שלכם במערכת ההצבעות')

    fill(VALID_FORM)
    await chooseDepartment('אחר')
    await user.click(registerButton())
    await expectBlocked(server, ['customDepartment'])
    setValue('customDepartment', 'מטבח מטוסים')
    await user.click(registerButton())
    await findDashboard()
    expect(bodyOf(callsTo(server, '/auth/register')[0]).department).toBe('מטבח מטוסים')
  })

  it.each([
    ['/login', ['email', 'password']],
    ['/register', ['email', 'password', 'confirmPassword']],
  ])('%s types credentials left to right, inside a right-to-left page', async (route, names) => {
    await open(route)
    for (const name of names) {
      expect(field(name), name).toHaveAttribute('dir', 'ltr')
      expect(document.querySelector(`label[for="${field(name).id}"]`), name).not.toHaveAttribute('dir')
    }
    expect(field('email').placeholder).toContain('לדוגמה: ')
    if (route === '/register') expect(field('fullName')).not.toHaveAttribute('dir')
  })
})

describe('layout, hover and keyboard', () => {
  it('shows the brand lockup in one centered column', async () => {
    await open('/login')
    const lockup = screen.getByRole('navigation', { name: 'כניסה למערכת' }).parentElement.previousElementSibling
    expect(lockup).toHaveClass('flex-col', 'items-center', 'text-center', 'mx-auto')
    expect(lockup).toHaveTextContent('AirFlow Relayמערכת ההצבעות של עובדי AirFlow')
    expect(lockup.querySelector('img')).toHaveAttribute('src', '/airflow-logo.png')
  })

  it('shows the diagram help as plain text without a frame', async () => {
    await open('/login')
    const caption = screen.getByTestId('relay-caption')
    expect(caption).toHaveTextContent(INSTRUCTION)
    expect(caption.className).not.toMatch(/border|glass|rounded|shadow|bg-/)
  })

  it('hovering the whole dark panel does not touch the form', async () => {
    const { user } = await open('/register')
    fill({ fullName: USER.fullName, email: USER.email })
    field('password').focus()
    const targets = [...document.querySelectorAll('[data-waypoint]'), screen.getByText('ההצבעה האישית גוברת')]
    expect(targets).toHaveLength(7)
    for (const target of targets) {
      await user.hover(target)
      expect(document.querySelectorAll('[data-state="active"]').length).toBeGreaterThan(0)
      await user.unhover(target)
    }
    expect(field('password')).toHaveFocus()
    expect(field('fullName')).toHaveValue(USER.fullName)
    expect(field('email')).toHaveValue(USER.email)
    expect(screen.queryByRole('img', { name: 'שגיאה' })).not.toBeInTheDocument()
  })

  it('completes registration with the keyboard only, in visual order', async () => {
    const { server, user } = await open('/register')
    field('fullName').focus()
    await user.keyboard(USER.fullName)
    await user.tab()
    expect(field('email')).toHaveFocus()
    await user.keyboard(USER.email)
    await user.tab()
    expect(screen.getByRole('button', { name: /^מחלקה/ })).toHaveFocus()
    await user.tab()
    expect(field('password')).toHaveFocus()
    await user.keyboard(PASSWORD)
    await user.tab()
    expect(screen.getByRole('button', { name: 'הצגת סיסמה' })).toHaveFocus()
    await user.tab()
    expect(field('confirmPassword')).toHaveFocus()
    await user.keyboard(`${PASSWORD}{Enter}`)
    await findDashboard()
    expect(callsTo(server, '/auth/register')).toHaveLength(1)
  })
})
