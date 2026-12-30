import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { bodyOf, callsTo, mockServer, renderApp } from '../test/helpers.jsx'

const NAME_REQUIRED = 'נא להזין שם מלא.'
const NAME_SHORT = 'השם צריך להכיל לפחות 2 תווים.'
const NAME_LONG = 'השם יכול להכיל עד 120 תווים.'
const EMAIL_REQUIRED = 'נא להזין כתובת אימייל.'
const EMAIL_INVALID = 'כתובת האימייל אינה תקינה. לדוגמה: dana@airflow.co.il'
const PASSWORD_REQUIRED = 'נא להזין סיסמה.'
const PASSWORD_SHORT = 'הסיסמה צריכה להכיל לפחות 8 תווים.'
const PASSWORD_LONG = 'הסיסמה יכולה להכיל עד 128 תווים.'
const PASSWORD_HEBREW = 'הסיסמה מכילה אותיות בעברית. נא להחליף את המקלדת לאנגלית.'
const PASSWORD_SPACES = 'הסיסמה לא יכולה להכיל רווחים.'
const PASSWORD_CHARACTERS = 'הסיסמה יכולה להכיל רק אותיות באנגלית, ספרות וסימנים.'
const PASSWORD_NO_UPPERCASE = 'חסרה בסיסמה אות גדולה באנגלית (A-Z).'
const PASSWORD_NO_SPECIAL = 'חסר בסיסמה סימן מיוחד, לדוגמה ! או @.'
const PASSWORD_NO_BOTH = 'חסרים בסיסמה אות גדולה באנגלית (A-Z) וסימן מיוחד.'
const CONFIRM_REQUIRED = 'נא להזין את הסיסמה פעם נוספת.'
const CONFIRM_MATCH = 'הסיסמאות תואמות'
const CONFIRM_MISMATCH = 'הסיסמאות אינן זהות.'
const CUSTOM_REQUIRED = 'נא לציין את שם המחלקה, או לבחור אפשרות אחרת ברשימה.'
const CUSTOM_SHORT = 'שם המחלקה צריך להכיל לפחות 2 תווים.'
const CUSTOM_LONG = 'שם המחלקה יכול להכיל עד 100 תווים.'

// confirmPassword: undefined means "the same as password".
const VALID_FORM = { fullName: 'דנה לוי', email: 'dana@airflow.co.il', department: '', customDepartment: '', password: 'AirFlow@2026' }

/** Every way one field can be invalid: the form changes and the expected message. */
const INVALID = {
  fullName: [
    { name: 'empty', changes: { fullName: '' }, error: NAME_REQUIRED },
    { name: 'whitespace', changes: { fullName: '   ' }, error: NAME_REQUIRED },
    { name: '1 character', changes: { fullName: 'ד' }, error: NAME_SHORT },
    { name: '121 characters', changes: { fullName: 'א'.repeat(121) }, error: NAME_LONG },
  ],
  email: [
    { name: 'empty', changes: { email: '' }, error: EMAIL_REQUIRED },
    { name: 'no @', changes: { email: 'dana.airflow.co.il' }, error: EMAIL_INVALID },
    { name: 'no TLD', changes: { email: 'dana@airflow' }, error: EMAIL_INVALID },
  ],
  customDepartment: [
    { name: 'empty', changes: { department: 'אחר', customDepartment: '' }, error: CUSTOM_REQUIRED },
    { name: 'whitespace', changes: { department: 'אחר', customDepartment: '   ' }, error: CUSTOM_REQUIRED },
    { name: '1 character', changes: { department: 'אחר', customDepartment: 'א' }, error: CUSTOM_SHORT },
    { name: '101 characters', changes: { department: 'אחר', customDepartment: 'א'.repeat(101) }, error: CUSTOM_LONG },
  ],
  password: [
    { name: '7 characters', changes: { password: 'Abcdef!' }, error: PASSWORD_SHORT },
    { name: '129 characters', changes: { password: `A!${'a'.repeat(127)}` }, error: PASSWORD_LONG },
    { name: 'whitespace', changes: { password: ' '.repeat(8) }, error: PASSWORD_REQUIRED },
    { name: 'Hebrew', changes: { password: 'אבגדהוזח' }, error: PASSWORD_HEBREW },
    { name: 'Hebrew and English', changes: { password: 'AirFlow!שלום' }, error: PASSWORD_HEBREW },
    { name: 'emoji', changes: { password: 'AirFlow!😀' }, error: PASSWORD_CHARACTERS },
    { name: 'space inside', changes: { password: 'Air Flow!1' }, error: PASSWORD_SPACES },
    { name: 'no uppercase', changes: { password: 'airflow!123' }, error: PASSWORD_NO_UPPERCASE },
    { name: 'no special', changes: { password: 'AirFlow1234' }, error: PASSWORD_NO_SPECIAL },
    { name: 'no uppercase and no special', changes: { password: 'airflow1234' }, error: PASSWORD_NO_BOTH },
  ],
  confirmPassword: [
    { name: 'mismatching', changes: { confirmPassword: 'different' }, error: CONFIRM_MISMATCH },
    { name: 'empty', changes: { confirmPassword: '' }, error: CONFIRM_REQUIRED },
  ],
}
const FIELDS = Object.keys(INVALID) // In screen order.
const LABELS = {
  fullName: 'שם מלא', email: 'אימייל', customDepartment: 'ציינו את שם המחלקה', password: 'סיסמה', confirmPassword: 'אימות סיסמה',
}

const field = (name) => screen.getByLabelText(LABELS[name])
const submitButton = () => screen.getByRole('button', { name: 'יצירת חשבון' })
const setValue = (name, value) => fireEvent.change(field(name), { target: { value } })
const markIn = (element) => within(element).queryByRole('img', { name: 'תקין' })

async function openRegister() {
  const server = mockServer()
  const { user } = renderApp('/register')
  await screen.findByLabelText(LABELS.fullName)
  return { server, user }
}

async function chooseDepartment(name) {
  fireEvent.click(screen.getByRole('button', { name: /^מחלקה/ }))
  fireEvent.click(await screen.findByRole('option', { name }))
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
}

async function fill(changes) {
  const form = { ...VALID_FORM, ...changes }
  setValue('fullName', form.fullName)
  setValue('email', form.email)
  if (form.department) await chooseDepartment(form.department)
  if (form.department === 'אחר') setValue('customDepartment', form.customDepartment)
  setValue('password', form.password)
  setValue('confirmPassword', form.confirmPassword ?? form.password)
}

/** `expected` maps each invalid field to its message; all other fields must be valid. */
async function expectBlocked(server, expected) {
  fireEvent.click(submitButton())
  for (const name of FIELDS) {
    const input = screen.queryByLabelText(LABELS[name])
    if (!input) continue // The free text exists only when "אחר" is selected.
    expect(input, name).toHaveAttribute('aria-invalid', String(name in expected))
    const message = expected[name] ?? (name === 'confirmPassword' ? CONFIRM_MATCH : '')
    if (name === 'password') {
      // The description is the error, if there is one, followed by the checklist.
      expect(input, name).toHaveAccessibleDescription(expect.stringMatching(message ? /^(?!8\+)/ : /^8\+/))
      expect(input, name).toHaveAccessibleDescription(expect.stringContaining(message))
    } else {
      expect(input, name).toHaveAccessibleDescription(message)
    }
  }
  expect(field(FIELDS.find((name) => name in expected))).toHaveFocus()
  expect(callsTo(server, '/auth/register')).toHaveLength(0)
}

describe('one invalid field at a time', () => {
  const cases = FIELDS.flatMap((name) => INVALID[name].map((variant) => ({ field: name, ...variant })))

  it.each(cases)('$field: $name', async (testCase) => {
    const { server } = await openRegister()
    await fill(testCase.changes)
    await expectBlocked(server, { [testCase.field]: testCase.error })
  })
})

describe('every combination of two or more invalid fields', () => {
  // Bit i of `mask` decides whether FIELDS[i] is invalid. The variant changes with the mask,
  // so different kinds of errors meet each other.
  const cases = []
  for (let mask = 1; mask < 2 ** FIELDS.length; mask += 1) {
    const invalidFields = FIELDS.filter((_, index) => mask & (1 << index))
    if (invalidFields.length < 2) continue
    const variants = invalidFields.map((name) => INVALID[name][mask % INVALID[name].length])
    cases.push({
      name: invalidFields.map((invalidField, index) => `${invalidField} (${variants[index].name})`).join(' + '),
      changes: Object.assign({}, ...variants.map((variant) => variant.changes)),
      expected: Object.fromEntries(invalidFields.map((invalidField, index) => [invalidField, variants[index].error])),
    })
  }

  it('covers all 26 field combinations', () => expect(cases).toHaveLength(26))

  it.each(cases)('$name', async ({ changes, expected }) => {
    const { server } = await openRegister()
    await fill(changes)
    await expectBlocked(server, expected)
  })
})

describe('valid forms: password x department', () => {
  const passwords = [
    { passwordName: '8 characters', password: 'Abcdef1!' },
    { passwordName: 'several specials', password: 'P@ss#Word$' },
    { passwordName: '128 characters', password: `A!${'a'.repeat(126)}` },
  ]
  const departments = [
    { department: '', sent: null },
    { department: 'צוות אוויר (טייסים ודיילים)', sent: 'צוות אוויר (טייסים ודיילים)' },
    { department: 'תפעול קרקע ולוגיסטיקה', sent: 'תפעול קרקע ולוגיסטיקה' },
    { department: 'הנדסה ותחזוקת מטוסים', sent: 'הנדסה ותחזוקת מטוסים' },
    { department: 'שירות לקוחות וחוויית נוסע', sent: 'שירות לקוחות וחוויית נוסע' },
    { department: 'טכנולוגיה ודיגיטל', sent: 'טכנולוגיה ודיגיטל' },
    { department: 'מטה והנהלה', sent: 'מטה והנהלה' },
    { department: 'אחר', customDepartment: '  מטבח מטוסים ', sent: 'מטבח מטוסים' },
  ]
  const cases = passwords.flatMap((password) => departments.map((department) => ({ ...password, ...department })))

  it.each(cases)('password $passwordName, department "$department"', async ({ password, department, customDepartment, sent }) => {
    const { server } = await openRegister()
    await fill({ fullName: '  דנה לוי ', password, department, customDepartment })
    fireEvent.click(submitButton())
    await screen.findByRole('heading', { name: /שלום/ })
    expect(callsTo(server, '/auth/register')).toHaveLength(1)
    expect(bodyOf(callsTo(server, '/auth/register')[0])).toEqual({
      fullName: 'דנה לוי', email: 'dana@airflow.co.il', password, department: sent, captchaToken: '',
    })
  })
})

describe('live feedback', () => {
  it('checks confirmPassword again when password changes', async () => {
    const { server } = await openRegister()
    await fill({})
    fireEvent.blur(field('confirmPassword'))
    expect(field('confirmPassword')).toHaveAttribute('aria-invalid', 'false')
    expect(markIn(field('confirmPassword').parentElement)).toBeInTheDocument()

    setValue('password', 'AirFlow@2027')
    // The green message fades out before the error takes its place.
    await waitFor(() => expect(field('confirmPassword')).toHaveAccessibleDescription(CONFIRM_MISMATCH))
    await expectBlocked(server, { confirmPassword: CONFIRM_MISMATCH })

    setValue('password', 'AirFlow@2026')
    expect(field('confirmPassword')).toHaveAttribute('aria-invalid', 'false')
  })

  it('marks both fields when a valid password becomes invalid after confirming it', async () => {
    const { server } = await openRegister()
    await fill({})
    fireEvent.blur(field('password'))
    fireEvent.blur(field('confirmPassword'))
    setValue('password', 'airflow@2026')
    await waitFor(() => expect(field('confirmPassword')).toHaveAccessibleDescription(CONFIRM_MISMATCH))
    await expectBlocked(server, { password: PASSWORD_NO_UPPERCASE, confirmPassword: CONFIRM_MISMATCH })
  })

  it('updates the password checklist while typing', async () => {
    await openRegister()
    const list = screen.getByRole('list', { name: 'דרישות הסיסמה' })
    const getStatus = () => within(list).getAllByRole('listitem').map((item) => item.textContent)

    expect(getStatus()).toEqual(['8+ תווים (חסר)', ' אנגלית בלבד (חסר)', ' אות גדולה (A-Z) (חסר)', ' סימן מיוחד (חסר)'])
    setValue('password', 'airflow1')
    expect(getStatus()).toEqual(['8+ תווים (הושלם)', ' אנגלית בלבד (הושלם)', ' אות גדולה (A-Z) (חסר)', ' סימן מיוחד (חסר)'])
    setValue('password', 'Airflow1!')
    expect(getStatus().join()).not.toContain('חסר')
    setValue('password', 'Airflow1!ש')
    expect(getStatus()[1]).toBe(' אנגלית בלבד (חסר)')
  })

  it('types email and passwords left to right', async () => {
    await openRegister()
    for (const name of ['email', 'password', 'confirmPassword']) {
      expect(field(name), name).toHaveAttribute('dir', 'ltr')
    }
  })

  it('lets the user leave "אחר" by choosing "ללא מחלקה"', async () => {
    const { server } = await openRegister()
    await fill({ department: 'אחר', customDepartment: '' })
    await expectBlocked(server, { customDepartment: CUSTOM_REQUIRED })

    await chooseDepartment('ללא מחלקה')
    await waitFor(() => expect(screen.queryByLabelText(LABELS.customDepartment)).not.toBeInTheDocument())
    fireEvent.click(submitButton())
    await screen.findByRole('heading', { name: /שלום/ })
    expect(bodyOf(callsTo(server, '/auth/register')[0]).department).toBeNull()
  })

  it('marks a chosen department as valid, and "אחר" only through its text field', async () => {
    await openRegister()
    const trigger = screen.getByRole('button', { name: /^מחלקה/ })
    await chooseDepartment('מטה והנהלה')
    expect(markIn(trigger)).toBeInTheDocument()

    await chooseDepartment('אחר')
    await waitFor(() => expect(markIn(trigger)).not.toBeInTheDocument())
    expect(field('customDepartment')).toHaveAttribute('aria-invalid', 'false')
    setValue('customDepartment', 'מטבח')
    fireEvent.blur(field('customDepartment'))
    expect(markIn(field('customDepartment').parentElement)).toBeInTheDocument()
  })
})
