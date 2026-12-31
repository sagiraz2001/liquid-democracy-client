// Matches section 3 of ../liquid-democracy-server/docs/api-contract.md
export const ERROR_CODES = {
  DATABASE: 1,
  WRONG_SCHEMA: 2,
  VALIDATION_FAILED: 3,
  EMAIL_TAKEN: 4,
  INVALID_CREDENTIALS: 5,
  CAPTCHA_FAILED: 6,
  TOO_MANY_ATTEMPTS: 7,
  INVALID_TOKEN: 8,
  NOT_FOUND: 9,
  INTERNAL: 10,
}

const ERROR_MESSAGES = {
  [ERROR_CODES.DATABASE]: 'השירות אינו זמין כרגע, נא לנסות שוב בעוד רגע.',
  [ERROR_CODES.WRONG_SCHEMA]: 'השירות אינו זמין כרגע, נא לנסות שוב בעוד רגע.',
  [ERROR_CODES.VALIDATION_FAILED]: 'אחד הנתונים שהוזנו אינו תקין — נא לבדוק את השדות.',
  [ERROR_CODES.EMAIL_TAKEN]: 'כתובת האימייל כבר רשומה במערכת.',
  [ERROR_CODES.INVALID_CREDENTIALS]: 'אימייל או סיסמה שגויים.',
  [ERROR_CODES.CAPTCHA_FAILED]: 'אימות האבטחה (reCAPTCHA) נכשל, נא לנסות שוב.',
  [ERROR_CODES.TOO_MANY_ATTEMPTS]: 'בוצעו יותר מדי ניסיונות כושלים — נא להמתין דקה ולנסות שוב.',
  [ERROR_CODES.INVALID_TOKEN]: 'פג תוקף החיבור — נא להתחבר מחדש.',
  [ERROR_CODES.NOT_FOUND]: 'המשאב המבוקש לא נמצא.',
  [ERROR_CODES.INTERNAL]: 'שגיאת שרת בלתי צפויה, נא לנסות שוב.',
}

// The general texts of these codes talk about logging in, or about no specific thing.
export const PROPOSAL_ERROR_MESSAGES = {
  [ERROR_CODES.VALIDATION_FAILED]: 'השרת לא קיבל את הבקשה. נא לבדוק את הפרטים ולנסות שוב.',
  [ERROR_CODES.TOO_MANY_ATTEMPTS]: 'פורסמו כמה הצעות בזמן קצר. נא להמתין דקה ולפרסם שוב.',
  [ERROR_CODES.NOT_FOUND]: 'ההצעה לא נמצאה.',
}

export const NETWORK_ERROR_MESSAGE = 'אין חיבור לשרת. נא לבדוק שהשרת פועל ולנסות שוב.'

export function getErrorMessage(errorCode) {
  return ERROR_MESSAGES[errorCode] ?? ERROR_MESSAGES[ERROR_CODES.INTERNAL]
}
