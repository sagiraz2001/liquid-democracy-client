import { describe, expect, it } from 'vitest'
import { DEPARTMENTS } from '../constants/departments.js'
import {
  PASSWORD_REQUIREMENTS, getFirstInvalidField, validateConfirmPassword, validateCustomDepartment, validateEmail, validateFullName,
  validateLoginForm, validateLoginPassword, validateRegisterForm, validateRegisterPassword,
} from './authValidation.js'

// The expected texts are written here in full, and not imported, so that the tests also catch
// a wrong or missing message.
const VALID = ''
const XSS = '<img src=x onerror=alert(1)>'
const NULL_CHARACTER = String.fromCharCode(0)

describe('validateEmail', () => {
  const REQUIRED = 'נא להזין כתובת אימייל.'
  const INVALID = 'כתובת האימייל אינה תקינה. לדוגמה: dana@airflow.co.il'
  const TOO_LONG = 'כתובת האימייל יכולה להכיל עד 254 תווים.'
  const emailOfLength = (length) => `${'a'.repeat(length - 14)}@airflow.co.il`

  it.each([
    ['empty', '', REQUIRED],
    ['whitespace', '   ', REQUIRED],
    ['tab and newline', '\t\n', REQUIRED],
    ['standard', 'dana@airflow.co.il', VALID],
    ['shortest useful', 'a@b.co', VALID],
    ['surrounding spaces', '  dana@airflow.co.il  ', VALID],
    ['subdomains', 'dana@mail.ops.airflow.co.il', VALID],
    ['plus tag', 'dana+votes@airflow.co.il', VALID],
    ['uppercase', 'Dana.Levi@AirFlow.CO.IL', VALID],
    ['dot, dash, underscore, digits', 'dana.levi_2-b@air-flow2.com', VALID],
    ['apostrophe', "o'neil@airflow.co.il", VALID],
    ['exact max 254', emailOfLength(254), VALID],
    ['max + 1', emailOfLength(255), TOO_LONG],
    ['no @', 'dana.airflow.co.il', INVALID],
    ['two @', 'dana@@airflow.co.il', INVALID],
    ['two separate @', 'dana@air@flow.co.il', INVALID],
    ['no local part', '@airflow.co.il', INVALID],
    ['no domain', 'dana@', INVALID],
    ['no TLD', 'dana@airflow', INVALID],
    ['one-letter TLD', 'dana@airflow.c', INVALID],
    ['numeric TLD', 'dana@10.0.0.12', INVALID],
    ['space inside', 'da na@airflow.co.il', INVALID],
    ['space in domain', 'dana@air flow.co.il', INVALID],
    ['leading dot', '.dana@airflow.co.il', INVALID],
    ['dot before @', 'dana.@airflow.co.il', INVALID],
    ['double dot', 'dana..levi@airflow.co.il', INVALID],
    ['dot after @', 'dana@.airflow.co.il', INVALID],
    ['trailing dot', 'dana@airflow.co.il.', INVALID],
    ['double dot in domain', 'dana@airflow..il', INVALID],
    ['domain starts with a dash', 'dana@-airflow.co.il', INVALID],
    ['Hebrew', 'דנה@airflow.co.il', INVALID],
    ['XSS', XSS, INVALID],
    ['XSS before @', '<script>@airflow.co.il', INVALID],
  ])('%s', (_, value, expected) => {
    expect(validateEmail(value)).toBe(expected)
  })

  it('answers quickly for a hostile input', () => {
    const start = performance.now()
    validateEmail(`${'a.'.repeat(120)}@`)
    validateEmail(`a@${'a-'.repeat(120)}!`)
    expect(performance.now() - start).toBeLessThan(100)
  })
})

const REQUIRED = 'נא להזין סיסמה.'
const HEBREW = 'הסיסמה מכילה אותיות בעברית. נא להחליף את המקלדת לאנגלית.'
const SPACES = 'הסיסמה לא יכולה להכיל רווחים.'
const CHARACTERS = 'הסיסמה יכולה להכיל רק אותיות באנגלית, ספרות וסימנים.'
const TOO_SHORT = 'הסיסמה צריכה להכיל לפחות 8 תווים.'
const TOO_LONG = 'הסיסמה יכולה להכיל עד 128 תווים.'
const NO_UPPERCASE = 'חסרה בסיסמה אות גדולה באנגלית (A-Z).'
const NO_SPECIAL = 'חסר בסיסמה סימן מיוחד, לדוגמה ! או @.'
const NO_BOTH = 'חסרים בסיסמה אות גדולה באנגלית (A-Z) וסימן מיוחד.'

describe('validateRegisterPassword', () => {
  it.each([
    ['exactly 8 characters', 'Abcdef1!'],
    ['mixed symbols', 'AirFlow@2026'],
    ['no digits', 'Abcdefg!'],
    ['exactly 128 characters', `A!${'a'.repeat(126)}`],
    ['several specials', 'P@ss#Word$'],
    ['uppercase and special at the end', 'abcdef!A'],
    ['XSS is only text', '<IMG/SRC=x>'],
  ])('accepts %s', (_, password) => {
    expect(validateRegisterPassword(password)).toBe(VALID)
  })

  it.each([
    ['empty', '', REQUIRED],
    ['8 spaces', ' '.repeat(8), REQUIRED],
    ['tab and newline', '\t\n', REQUIRED],
    ['7 characters', 'Abcdef!', TOO_SHORT],
    ['1 character', 'A', TOO_SHORT],
    ['129 characters', `A!${'a'.repeat(127)}`, TOO_LONG],
    ['only Hebrew', 'אבגדהוזח', HEBREW],
    ['Hebrew mixed with a valid password', 'AirFlow!שלום', HEBREW],
    ['one Hebrew letter', 'AirFlow@2026א', HEBREW],
    ['Hebrew vowel sign', 'AirFlow@2026\u05B8', HEBREW],
    ['accented letter', 'AirFlow!é', CHARACTERS],
    ['symbol outside ASCII', 'AirFlow!✈', CHARACTERS],
    ['emoji', 'AirFlow!😀', CHARACTERS],
    ['Cyrillic letters that look English', 'АirFlow!12', CHARACTERS],
    ['right-to-left mark', 'AirFlow@2026\u200F', CHARACTERS],
    ['control character', `AirFlow@2026${NULL_CHARACTER}`, CHARACTERS],
    ['space inside', 'Air Flow!1', SPACES],
    ['space at the start', ' AirFlow!1', SPACES],
    ['space at the end', 'AirFlow!1 ', SPACES],
    ['non-breaking space', 'Air\u00A0Flow!1', SPACES],
    ['no uppercase', 'airflow!123', NO_UPPERCASE],
    ['no special', 'AirFlow1234', NO_SPECIAL],
    ['no uppercase and no special', 'airflow1234', NO_BOTH],
    ['digits and special', '1234567!', NO_UPPERCASE],
    ['only uppercase', 'ABCDEFGH', NO_SPECIAL],
    ['only specials', '!@#$%^&*', NO_UPPERCASE],
    ['only digits', '12345678', NO_BOTH],
  ])('rejects %s', (_, password, message) => {
    expect(validateRegisterPassword(password)).toBe(message)
  })

  it('classifies each of the 128 ASCII characters correctly', () => {
    const specials = '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'
    expect(specials).toHaveLength(32)
    for (let code = 0; code < 128; code += 1) {
      const character = String.fromCharCode(code)
      let expected = NO_SPECIAL // Letters and digits do not count as special.
      if (specials.includes(character)) expected = VALID
      else if (/\s/.test(character)) expected = SPACES
      else if (code < 32 || code === 127) expected = CHARACTERS
      expect(validateRegisterPassword(`Abcdefgh${character}`), `character code ${code}`).toBe(expected)
    }
  })

  it('checks every combination of length, character groups and forbidden characters', () => {
    const forbiddenParts = [['', ''], ['א', HEBREW], [' ', SPACES], ['é', CHARACTERS]]
    let total = 0
    let accepted = 0
    for (const length of [7, 8, 9, 127, 128, 129])
      for (const uppercase of ['', 'A'])
        for (const special of ['', '!'])
          for (const digit of ['', '7'])
            for (const [forbidden, forbiddenMessage] of forbiddenParts) {
              const password = (uppercase + special + digit + forbidden).padEnd(length, 'a')
              let expected = VALID
              if (forbidden) expected = forbiddenMessage
              else if (length < 8) expected = TOO_SHORT
              else if (length > 128) expected = TOO_LONG
              else if (!uppercase && !special) expected = NO_BOTH
              else if (!uppercase) expected = NO_UPPERCASE
              else if (!special) expected = NO_SPECIAL
              expect(validateRegisterPassword(password), JSON.stringify(password)).toBe(expected)
              total += 1
              if (expected === VALID) accepted += 1
            }
    expect(total).toBe(192) // 6 x 2 x 2 x 2 x 4
    expect(accepted).toBe(8) // 4 lengths, with and without a digit
  })
})

describe('PASSWORD_REQUIREMENTS', () => {
  // The requirements that are met, in checklist order.
  it.each([
    ['', []],
    ['a', ['english']],
    ['A', ['english', 'uppercase']],
    ['A!', ['english', 'uppercase', 'special']],
    ['Abcdef1!', ['length', 'english', 'uppercase', 'special']],
    ['airflow1234', ['length', 'english']],
    ['אבגדהוזח', ['length']],
    ['AirFlow!שלום', ['length', 'uppercase', 'special']],
    ['Air Flow!1', ['length', 'uppercase', 'special']],
  ])('%j meets %j', (password, expected) => {
    const met = PASSWORD_REQUIREMENTS.filter((requirement) => requirement.isMet(password))
    expect(met.map((requirement) => requirement.name)).toEqual(expected)
  })
})

describe('validateLoginPassword', () => {
  it.each([
    ['empty', '', REQUIRED],
    ['whitespace', '   ', REQUIRED],
    ['short', 'x', VALID],
    ['weak', 'password', VALID],
    ['with a space', 'pass word', VALID],
    ['128 characters', 'a'.repeat(128), VALID],
    ['129 characters', 'a'.repeat(129), TOO_LONG],
    ['Hebrew keyboard', 'שןרכךם', HEBREW],
    ['mixed Hebrew', 'AirFlow!שלום', HEBREW],
    ['emoji', 'AirFlow!😀', CHARACTERS],
    ['accented letter', 'AirFlow!é', CHARACTERS],
  ])('%s', (_, password, expected) => {
    expect(validateLoginPassword(password)).toBe(expected)
  })
})

describe('validateConfirmPassword', () => {
  const REQUIRED = 'נא להזין את הסיסמה פעם נוספת.'
  const MISMATCH = 'הסיסמאות אינן זהות.'

  it.each([
    ['empty', 'password', '', REQUIRED],
    ['both empty', '', '', REQUIRED],
    ['identical', 'password', 'password', VALID],
    ['identical Hebrew', 'סיסמה-טובה', 'סיסמה-טובה', VALID],
    ['different case', 'password', 'Password', MISMATCH],
    ['trailing space', 'password', 'password ', MISMATCH],
    ['whitespace only', 'password', '   ', MISMATCH],
    ['one character missing', 'password', 'passwor', MISMATCH],
    ['XSS', 'password', XSS, MISMATCH],
  ])('%s', (_, password, confirm, expected) => {
    expect(validateConfirmPassword(password, confirm)).toBe(expected)
  })
})

describe('validateFullName', () => {
  it.each([
    ['empty', '', 'נא להזין שם מלא.'],
    ['whitespace', '   ', 'נא להזין שם מלא.'],
    ['min - 1', 'ד', 'השם צריך להכיל לפחות 2 תווים.'],
    ['min - 1 with spaces', '  ד  ', 'השם צריך להכיל לפחות 2 תווים.'],
    ['exact min', 'דן', VALID],
    ['Hebrew', 'דנה לוי', VALID],
    ['English', 'Dana Levi', VALID],
    ['hyphen and apostrophe', "ז'קלין בן-דוד O'Neil", VALID],
    ['exact max', 'א'.repeat(120), VALID],
    ['exact max with spaces around', ` ${'א'.repeat(120)} `, VALID],
    ['max + 1', 'א'.repeat(121), 'השם יכול להכיל עד 120 תווים.'],
    ['control character', `דנה${NULL_CHARACTER}לוי`, 'הטקסט מכיל תווים שאינם נתמכים. נא להקליד אותו מחדש.'],
    ['XSS is only text', XSS, VALID],
  ])('%s', (_, value, expected) => {
    expect(validateFullName(value)).toBe(expected)
  })
})

describe('validateCustomDepartment', () => {
  const REQUIRED = 'נא לציין את שם המחלקה, או לבחור אפשרות אחרת ברשימה.'

  it.each([
    ['empty', '', REQUIRED],
    ['whitespace', '   ', REQUIRED],
    ['min - 1', 'א', 'שם המחלקה צריך להכיל לפחות 2 תווים.'],
    ['exact min', 'IT', VALID],
    ['typical', 'מטבח מטוסים', VALID],
    ['symbols', 'R&D / מו"פ', VALID],
    ['exact max', 'א'.repeat(100), VALID],
    ['max + 1', 'א'.repeat(101), 'שם המחלקה יכול להכיל עד 100 תווים.'],
    ['control character', `מטבח${NULL_CHARACTER}`, 'הטקסט מכיל תווים שאינם נתמכים. נא להקליד אותו מחדש.'],
    ['XSS is only text', XSS, VALID],
  ])('"אחר" with %s', (_, value, expected) => {
    expect(validateCustomDepartment('אחר', value)).toBe(expected)
  })

  it.each(['', ...DEPARTMENTS.filter((name) => name !== 'אחר')])('%j needs no free text', (department) => {
    expect(validateCustomDepartment(department, '')).toBe(VALID)
  })
})

describe('whole forms', () => {
  it('checks every combination of the register field variants', () => {
    // [value, is it valid?]
    const names = [['דנה לוי', true], ['', false], ['ד', false], ['א'.repeat(121), false]]
    const emails = [['dana@airflow.co.il', true], ['', false], ['dana@airflow', false]]
    const passwords = [
      ['Abcdef1!', true], ['AirFlow@2026', true], [`A!${'a'.repeat(126)}`, true],
      ['Abcdef!', false], [`A!${'a'.repeat(127)}`, false], [' '.repeat(8), false],
      ['AirFlow!שלום', false], ['airflow!123', false], ['AirFlow1234', false],
    ]
    const confirmations = [[(password) => password, true], [(password) => `${password}x`, false], [() => '', false]]
    const departments = [
      ['', '', true], ['מטה והנהלה', '', true], ['אחר', 'מטבח', true],
      ['אחר', '', false], ['אחר', '   ', false], ['אחר', 'א'.repeat(101), false],
    ]

    let total = 0
    let validForms = 0
    for (const [fullName, nameOk] of names)
      for (const [email, emailOk] of emails)
        for (const [password, passwordOk] of passwords)
          for (const [confirm, confirmOk] of confirmations)
            for (const [department, customDepartment, departmentOk] of departments) {
              const form = { fullName, email, password, confirmPassword: confirm(password), department, customDepartment }
              const errors = validateRegisterForm(form)
              const isFieldValid = Object.fromEntries(Object.entries(errors).map(([field, error]) => [field, error === '']))
              expect(isFieldValid, JSON.stringify(form)).toEqual({
                fullName: nameOk, email: emailOk, customDepartment: departmentOk, password: passwordOk, confirmPassword: confirmOk,
              })
              const isFormValid = nameOk && emailOk && passwordOk && confirmOk && departmentOk
              expect(getFirstInvalidField(errors) === undefined).toBe(isFormValid)
              total += 1
              if (isFormValid) validForms += 1
            }
    expect(total).toBe(1944) // 4 x 3 x 9 x 3 x 6
    expect(validForms).toBe(9) // 3 passwords x 3 department modes
  })

  it('reports the first invalid field in screen order', () => {
    expect(getFirstInvalidField(validateLoginForm({ email: '', password: '' }))).toBe('email')
    expect(getFirstInvalidField(validateLoginForm({ email: 'a@b.co', password: '' }))).toBe('password')
    expect(getFirstInvalidField(validateLoginForm({ email: 'a@b.co', password: 'x' }))).toBeUndefined()
  })
})
