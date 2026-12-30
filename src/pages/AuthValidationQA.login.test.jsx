import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { bodyOf, callsTo, mockServer, renderApp } from '../test/helpers.jsx'

const EMAIL_REQUIRED = 'נא להזין כתובת אימייל.'
const EMAIL_INVALID = 'כתובת האימייל אינה תקינה. לדוגמה: dana@airflow.co.il'
const PASSWORD_REQUIRED = 'נא להזין סיסמה.'
const PASSWORD_HEBREW = 'הסיסמה מכילה אותיות בעברית. נא להחליף את המקלדת לאנגלית.'
const PASSWORD_TOO_LONG = 'הסיסמה יכולה להכיל עד 128 תווים.'

// error: '' means the value is valid
const EMAILS = [
  { name: 'valid', value: 'dana@airflow.co.il', error: '' },
  { name: 'empty', value: '', error: EMAIL_REQUIRED },
  { name: 'malformed', value: 'dana@airflow', error: EMAIL_INVALID },
  { name: 'whitespace', value: '   ', error: EMAIL_REQUIRED },
]
const PASSWORDS = [
  { name: 'valid', value: 'password', error: '' },
  { name: 'empty', value: '', error: PASSWORD_REQUIRED },
  { name: 'whitespace', value: '   ', error: PASSWORD_REQUIRED },
  { name: 'over 128', value: 'a'.repeat(129), error: PASSWORD_TOO_LONG },
  { name: 'Hebrew keyboard', value: 'שלום1234', error: PASSWORD_HEBREW },
]
const COMBINATIONS = EMAILS.flatMap((email) => PASSWORDS.map((password) => ({ email, password })))

function expectField(input, error) {
  expect(input).toHaveAttribute('aria-invalid', String(error !== ''))
  expect(input).toHaveAccessibleDescription(error)
}

const markIn = (input) => within(input.parentElement).queryByRole('img', { name: 'תקין' })

async function openLogin() {
  const server = mockServer()
  const { user } = renderApp('/login')
  const email = await screen.findByLabelText('אימייל')
  const password = screen.getByLabelText('סיסמה')
  const submit = screen.getByRole('button', { name: 'התחברות' })
  return { server, user, email, password, submit }
}

describe('login matrix: email x password', () => {
  it.each(COMBINATIONS)('email $email.name, password $password.name', async (combination) => {
    const { server, email, password, submit } = await openLogin()
    fireEvent.change(email, { target: { value: combination.email.value } })
    fireEvent.change(password, { target: { value: combination.password.value } })

    if (combination.email.error || combination.password.error) {
      fireEvent.click(submit)
      expectField(email, combination.email.error)
      expectField(password, combination.password.error)
      expect(combination.email.error ? email : password).toHaveFocus()
      expect(callsTo(server, '/auth/login')).toHaveLength(0)
      return
    }
    fireEvent.blur(email)
    fireEvent.blur(password)
    expectField(email, '')
    expectField(password, '')
    expect(markIn(email)).toBeInTheDocument()
    expect(markIn(password)).toBeInTheDocument()
    fireEvent.click(submit)
    await screen.findByRole('heading', { name: /שלום/ })
    expect(callsTo(server, '/auth/login')).toHaveLength(1)
  })

  it.each([
    ['surrounding spaces', '  dana@airflow.co.il ', 'password', 'dana@airflow.co.il'],
    ['uppercase', 'Dana@AirFlow.co.il', 'password', 'Dana@AirFlow.co.il'],
    ['plus tag and subdomain', 'dana+1@ops.airflow.co.il', 'password', 'dana+1@ops.airflow.co.il'],
    ['128-character password', 'dana@airflow.co.il', 'a'.repeat(128), 'dana@airflow.co.il'],
    ['short password is left to the server', 'dana@airflow.co.il', 'x', 'dana@airflow.co.il'],
    ['password with spaces is not trimmed', 'dana@airflow.co.il', ' pass word ', 'dana@airflow.co.il'],
  ])('sends the exact payload: %s', async (_, emailValue, passwordValue, sentEmail) => {
    const { server, email, password, submit } = await openLogin()
    fireEvent.change(email, { target: { value: emailValue } })
    fireEvent.change(password, { target: { value: passwordValue } })
    fireEvent.click(submit)
    await screen.findByRole('heading', { name: /שלום/ })
    expect(bodyOf(callsTo(server, '/auth/login')[0])).toEqual({ email: sentEmail, password: passwordValue, captchaToken: '' })
  })
})

describe('when feedback appears', () => {
  it('waits for the first blur, and then follows every change', async () => {
    const { user, email } = await openLogin()
    await user.type(email, 'dana')
    expectField(email, '')
    expect(markIn(email)).not.toBeInTheDocument()

    await user.tab()
    expectField(email, EMAIL_INVALID)

    await user.type(email, '@airflow.co.il')
    expectField(email, '')
    expect(markIn(email)).toBeInTheDocument()

    await user.clear(email)
    expectField(email, EMAIL_REQUIRED)
    await waitFor(() => expect(markIn(email)).not.toBeInTheDocument())
  })

  it('does not blur the field when the submit button is pressed, so the click is not lost', async () => {
    const { user, password, submit } = await openLogin()
    await user.click(password)
    await user.pointer({ target: submit, keys: '[MouseLeft>]' })
    expect(password).toHaveFocus()
    expectField(password, '')
  })
})
