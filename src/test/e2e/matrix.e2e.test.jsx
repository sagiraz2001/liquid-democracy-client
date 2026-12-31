// Every listed value of every field, in combination, through the real forms.
// The first item of each row is its name, and `ok` says if the client should accept it.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { USER, bodyOf, callsTo, fail, mockServer, renderApp } from '../helpers.jsx'

const XSS_IMAGE = '<img src=x onerror=alert(1)>'
const EMAILS = [
  ['empty', '', false],
  ['whitespace', '   ', false],
  ['abc', 'abc', false],
  ['abc@', 'abc@', false],
  ['@domain.com', '@domain.com', false],
  ['a b@c.com', 'a b@c.com', false],
  ['test@domain', 'test@domain', false],
  ['SQL injection', "' OR 1=1--", false],
  ['XSS', '<script>alert(1)</script>', false],
  ['valid', USER.email, true],
]
// [name, value, valid for registration, valid for login]. Login leaves weak passwords to the server.
const PASSWORDS = [
  ['empty', '', false, false],
  ['7 characters', 'Abcde1!', false, true],
  ['8 characters', 'Abcdef1!', true, true],
  ['128 characters', `A!${'a'.repeat(126)}`, true, true],
  ['129 characters', `A!${'a'.repeat(127)}`, false, false],
  ['Hebrew', 'אבגדהוזח!A', false, false],
  ['space inside', 'Air Flow!1', false, true],
  ['no uppercase', 'airflow!123', false, true],
  ['no special character', 'AirFlow1234', false, true],
  ['SQL injection', "' OR 1=1--", false, true],
]
const CONFIRMATIONS = [
  ['empty', () => ''],
  ['mismatch', (password) => `${password}x`],
  ['match', (password) => password],
]

const LABELS = { fullName: 'שם מלא', email: 'אימייל', customDepartment: 'ציינו את שם המחלקה', password: 'סיסמה', confirmPassword: 'אימות סיסמה' }
const field = (name) => screen.getByLabelText(LABELS[name])
const setValue = (name, value) => fireEvent.change(field(name), { target: { value } })

/** Submits and compares the whole form with the expected result. */
async function submitAndCheck(server, buttonName, endpoint, invalidFields, visibleFields) {
  fireEvent.click(screen.getByRole('button', { name: buttonName }))
  await act(async () => {}) // A request starts only after the reCAPTCHA step.
  if (invalidFields.length === 0) {
    await waitFor(() => expect(callsTo(server, endpoint)).toHaveLength(1))
    return bodyOf(callsTo(server, endpoint)[0])
  }
  for (const name of visibleFields) {
    const isInvalid = invalidFields.includes(name)
    expect(field(name), name).toHaveAttribute('aria-invalid', String(isInvalid))
    const icons = within(field(name).parentElement).queryAllByRole('img', { name: 'שגיאה' })
    expect(icons, name).toHaveLength(isInvalid ? 1 : 0)
    if (isInvalid) expect(field(name), name).toHaveAccessibleDescription(/\S/)
  }
  expect(field(invalidFields[0])).toHaveFocus()
  expect(server).toHaveBeenCalledTimes(1) // Only /auth/me on page load
  return null
}

// The server refuses every request, so the form stays open and only the client is tested.
const openForm = async (route) => {
  const server = mockServer({ '/auth/login': () => fail(401, 5), '/auth/register': () => fail(409, 4) })
  renderApp(route)
  await screen.findByLabelText(LABELS.email)
  return server
}

describe('login: every email x every password', () => {
  const cases = EMAILS.flatMap(([emailName, email, isEmailOk]) => (
    PASSWORDS.map(([passwordName, password, , isPasswordOk]) => ({ emailName, email, isEmailOk, passwordName, password, isPasswordOk }))
  ))
  it.each(cases)('email $emailName, password $passwordName', async ({ email, isEmailOk, password, isPasswordOk }) => {
    const server = await openForm('/login')
    setValue('email', email)
    setValue('password', password)
    const invalid = [!isEmailOk && 'email', !isPasswordOk && 'password'].filter(Boolean)
    const body = await submitAndCheck(server, 'התחברות', '/auth/login', invalid, ['email', 'password'])
    if (body) expect(body).toEqual({ email, password, captchaToken: '' })
  })
})

describe('register: every email x every password x every confirmation', () => {
  const cases = EMAILS.flatMap(([emailName, email, isEmailOk]) => (
    PASSWORDS.flatMap(([passwordName, password, isPasswordOk]) => (
      CONFIRMATIONS.map(([confirmName, getConfirm]) => ({ emailName, email, isEmailOk, passwordName, password, isPasswordOk, confirmName, confirm: getConfirm(password) }))
    ))
  ))
  it.each(cases)('email $emailName, password $passwordName, confirmation $confirmName', async (testCase) => {
    const { email, isEmailOk, password, isPasswordOk, confirm } = testCase
    const server = await openForm('/register')
    setValue('fullName', USER.fullName)
    setValue('email', email)
    setValue('password', password)
    setValue('confirmPassword', confirm)
    const isConfirmOk = confirm !== '' && confirm === password
    expect(screen.queryAllByText('הסיסמאות תואמות')).toHaveLength(isConfirmOk ? 1 : 0)
    const invalid = [!isEmailOk && 'email', !isPasswordOk && 'password', !isConfirmOk && 'confirmPassword'].filter(Boolean)
    const body = await submitAndCheck(server, 'יצירת חשבון', '/auth/register', invalid, ['fullName', 'email', 'password', 'confirmPassword'])
    if (body) expect(body).toEqual({ fullName: USER.fullName, email, password, department: null, captchaToken: '' })
  })
})

describe('register: every name x every department choice', () => {
  const NAMES = [['empty', '', false], ['invisible characters', '\u200b\u200f', false], ['valid', USER.fullName, true], ['XSS', XSS_IMAGE, true]]
  // [name, menu option, free text, valid, value sent]
  const CHOICES = [
    ['blank', null, null, true, null],
    ['selected', 'מטה והנהלה', null, true, 'מטה והנהלה'],
    ['other, empty', 'אחר', '', false, null],
    ['other, invisible characters', 'אחר', '\u200b\u200f', false, null],
    ['other, filled', 'אחר', 'מטבח מטוסים', true, 'מטבח מטוסים'],
    ['other, XSS', 'אחר', XSS_IMAGE, true, XSS_IMAGE],
  ]
  const cases = NAMES.flatMap(([nameName, fullName, isNameOk]) => (
    CHOICES.map(([choiceName, option, text, isChoiceOk, sent]) => ({ nameName, fullName, isNameOk, choiceName, option, text, isChoiceOk, sent }))
  ))
  it.each(cases)('name $nameName, department $choiceName', async ({ fullName, isNameOk, option, text, isChoiceOk, sent }) => {
    const server = await openForm('/register')
    if (option) {
      fireEvent.click(screen.getByRole('button', { name: /^מחלקה/ }))
      fireEvent.click(await screen.findByRole('option', { name: option }))
      await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    }
    if (text) setValue('customDepartment', text)
    const password = 'Abcdef1!'
    setValue('fullName', fullName)
    setValue('email', USER.email)
    setValue('password', password)
    setValue('confirmPassword', password)
    const visible = Object.keys(LABELS).filter((name) => name !== 'customDepartment' || option === 'אחר')
    const invalid = [!isNameOk && 'fullName', !isChoiceOk && 'customDepartment'].filter(Boolean)
    const body = await submitAndCheck(server, 'יצירת חשבון', '/auth/register', invalid, visible)
    if (body) expect(body).toEqual({ fullName, email: USER.email, password, department: sent, captchaToken: '' })
    expect(document.querySelector('img[src="x"]')).toBeNull()
  })
})
