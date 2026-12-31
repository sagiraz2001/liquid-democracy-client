// The only place with validation rules for the auth forms. Every function is pure and returns
// a Hebrew error message, or '' when the value is valid.
// This is quick feedback only: the server checks again. Rules here may be stricter than the
// server's, but never looser, so a form that passes here is not rejected there with code 3.
import { OTHER_DEPARTMENT } from '../constants/departments.js'

export const MAX_EMAIL_LENGTH = 254
export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 128
export const MIN_NAME_LENGTH = 2
export const MAX_NAME_LENGTH = 120
export const MIN_DEPARTMENT_LENGTH = 2
export const MAX_DEPARTMENT_LENGTH = 100

export const MESSAGES = {
  emailRequired: 'נא להזין כתובת אימייל.',
  emailInvalid: 'כתובת האימייל אינה תקינה. לדוגמה: dana@airflow.co.il',
  emailTooLong: `כתובת האימייל יכולה להכיל עד ${MAX_EMAIL_LENGTH} תווים.`,
  passwordRequired: 'נא להזין סיסמה.',
  passwordTooShort: `הסיסמה צריכה להכיל לפחות ${MIN_PASSWORD_LENGTH} תווים.`,
  passwordTooLong: `הסיסמה יכולה להכיל עד ${MAX_PASSWORD_LENGTH} תווים.`,
  passwordHebrew: 'הסיסמה מכילה אותיות בעברית. נא להחליף את המקלדת לאנגלית.',
  passwordSpaces: 'הסיסמה לא יכולה להכיל רווחים.',
  passwordCharacters: 'הסיסמה יכולה להכיל רק אותיות באנגלית, ספרות וסימנים.',
  passwordNoUppercase: 'חסרה בסיסמה אות גדולה באנגלית (A-Z).',
  passwordNoSpecial: 'חסר בסיסמה סימן מיוחד, לדוגמה ! או @.',
  passwordNoUppercaseOrSpecial: 'חסרים בסיסמה אות גדולה באנגלית (A-Z) וסימן מיוחד.',
  confirmRequired: 'נא להזין את הסיסמה פעם נוספת.',
  confirmMismatch: 'הסיסמאות אינן זהות.',
  nameRequired: 'נא להזין שם מלא.',
  nameTooShort: `השם צריך להכיל לפחות ${MIN_NAME_LENGTH} תווים.`,
  nameTooLong: `השם יכול להכיל עד ${MAX_NAME_LENGTH} תווים.`,
  departmentRequired: 'נא לציין את שם המחלקה, או לבחור אפשרות אחרת ברשימה.',
  departmentTooShort: `שם המחלקה צריך להכיל לפחות ${MIN_DEPARTMENT_LENGTH} תווים.`,
  departmentTooLong: `שם המחלקה יכול להכיל עד ${MAX_DEPARTMENT_LENGTH} תווים.`,
  controlCharacters: 'הטקסט מכיל תווים שאינם נתמכים. נא להקליד אותו מחדש.',
}

// Dot-separated parts, so a dot can never be first, last or doubled. The domain ends with a TLD.
const EMAIL_PATTERN = /^[a-z0-9_%+'-]+(\.[a-z0-9_%+'-]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/i
// Printable ASCII without the space: English letters, digits and keyboard symbols.
const ENGLISH_ONLY = /^[\x21-\x7E]+$/
const UPPERCASE_LETTER = /[A-Z]/
const SPECIAL_CHARACTER = /[!-/:-@[-`{-~]/ // The four ASCII symbol ranges around 0-9, A-Z and a-z
const HEBREW_LETTER = /\p{Script=Hebrew}/u
const NON_ASCII = /\P{ASCII}/u
const CONTROL_CHARACTERS = /\p{Cc}/u
const INVISIBLE_CHARACTERS = /\p{Cf}/gu // Such as a zero-width space

/** Counts what a person sees as characters: an emoji is 1, although its .length is 2. */
export function countCharacters(text) {
  return [...text].length
}

/** The server removes invisible characters too, so a name made only of them is empty. */
function cleanText(value) {
  return value.replace(INVISIBLE_CHARACTERS, '').trim()
}

export function validateEmail(value) {
  const email = value.trim()
  if (!email) return MESSAGES.emailRequired
  if (email.length > MAX_EMAIL_LENGTH) return MESSAGES.emailTooLong
  if (!EMAIL_PATTERN.test(email)) return MESSAGES.emailInvalid
  return ''
}

/** What a new password needs, in the order the checklist under the field shows it. */
export const PASSWORD_REQUIREMENTS = [
  { name: 'length', prefix: '8+', label: 'תווים', isMet: (password) => password.length >= MIN_PASSWORD_LENGTH },
  { name: 'english', label: 'אנגלית בלבד', isMet: (password) => ENGLISH_ONLY.test(password) },
  { name: 'uppercase', label: 'אות גדולה (A-Z)', isMet: (password) => UPPERCASE_LETTER.test(password) },
  { name: 'special', label: 'סימן מיוחד', isMet: (password) => SPECIAL_CHARACTER.test(password) },
]

/**
 * Login does not repeat the rules for new passwords: the server decides if the password is right.
 * It only catches typing with a Hebrew keyboard, which can never match.
 */
export function validateLoginPassword(password) {
  if (!password.trim()) return MESSAGES.passwordRequired
  if (HEBREW_LETTER.test(password)) return MESSAGES.passwordHebrew
  if (NON_ASCII.test(password)) return MESSAGES.passwordCharacters
  if (password.length > MAX_PASSWORD_LENGTH) return MESSAGES.passwordTooLong
  return ''
}

export function validateRegisterPassword(password) {
  if (!password.trim()) return MESSAGES.passwordRequired
  if (HEBREW_LETTER.test(password)) return MESSAGES.passwordHebrew
  if (/\s/.test(password)) return MESSAGES.passwordSpaces
  if (!ENGLISH_ONLY.test(password)) return MESSAGES.passwordCharacters
  if (password.length < MIN_PASSWORD_LENGTH) return MESSAGES.passwordTooShort
  if (password.length > MAX_PASSWORD_LENGTH) return MESSAGES.passwordTooLong

  const hasUppercase = UPPERCASE_LETTER.test(password)
  const hasSpecial = SPECIAL_CHARACTER.test(password)
  if (!hasUppercase && !hasSpecial) return MESSAGES.passwordNoUppercaseOrSpecial
  if (!hasUppercase) return MESSAGES.passwordNoUppercase
  if (!hasSpecial) return MESSAGES.passwordNoSpecial
  return ''
}

export function validateConfirmPassword(password, confirmPassword) {
  if (!confirmPassword) return MESSAGES.confirmRequired
  if (password !== confirmPassword) return MESSAGES.confirmMismatch
  return ''
}

export function validateFullName(value) {
  const name = cleanText(value)
  if (!name) return MESSAGES.nameRequired
  if (countCharacters(name) < MIN_NAME_LENGTH) return MESSAGES.nameTooShort
  if (name.length > MAX_NAME_LENGTH) return MESSAGES.nameTooLong
  if (CONTROL_CHARACTERS.test(name)) return MESSAGES.controlCharacters
  return ''
}

/** The free text is checked only when "אחר" is selected. No department at all is valid. */
export function validateCustomDepartment(department, customDepartment) {
  if (department !== OTHER_DEPARTMENT) return ''
  const name = cleanText(customDepartment)
  if (!name) return MESSAGES.departmentRequired
  if (countCharacters(name) < MIN_DEPARTMENT_LENGTH) return MESSAGES.departmentTooShort
  if (name.length > MAX_DEPARTMENT_LENGTH) return MESSAGES.departmentTooLong
  if (CONTROL_CHARACTERS.test(name)) return MESSAGES.controlCharacters
  return ''
}

/** Form validators return one message per field, in screen order. */
export function validateLoginForm({ email, password }) {
  return { email: validateEmail(email), password: validateLoginPassword(password) }
}

export function validateRegisterForm({ fullName, email, department, customDepartment, password, confirmPassword }) {
  return {
    fullName: validateFullName(fullName),
    email: validateEmail(email),
    customDepartment: validateCustomDepartment(department, customDepartment),
    password: validateRegisterPassword(password),
    confirmPassword: validateConfirmPassword(password, confirmPassword),
  }
}

/** The name of the first field with an error, or undefined when the form is valid. */
export function getFirstInvalidField(errors) {
  return Object.keys(errors).find((field) => errors[field])
}
