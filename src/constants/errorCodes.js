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
  VOTING_NOT_STARTED: 11,
  VOTING_ENDED: 12,
  TOO_MANY_VOTES: 13,
  TOO_MANY_STREAMS: 14,
  SELF_DELEGATION: 15,
  DELEGATION_CYCLE: 16,
  DELEGATE_NOT_FOUND: 17,
  TOO_MANY_DELEGATIONS: 18,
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
  [ERROR_CODES.VOTING_NOT_STARTED]: 'ההצבעה טרם נפתחה.',
  [ERROR_CODES.VOTING_ENDED]: 'מועד ההצבעה הסתיים ולא ניתן לשנות את הקול.',
  [ERROR_CODES.TOO_MANY_VOTES]: 'יותר מדי שינויי הצבעה. נסו שוב בעוד דקה.',
  [ERROR_CODES.TOO_MANY_STREAMS]: 'יותר מדי חלונות פתוחים. סגרו חלון ונסו שוב.',
  [ERROR_CODES.SELF_DELEGATION]: 'אי אפשר לבחור בעצמך כנציג.',
  [ERROR_CODES.DELEGATION_CYCLE]: 'בחירה זו יוצרת מעגל האצלה ולכן אינה אפשרית.',
  [ERROR_CODES.DELEGATE_NOT_FOUND]: 'העובד/ת שנבחר/ה כבר לא מופיע/ה ברשימת עובדי AirFlow.',
  [ERROR_CODES.TOO_MANY_DELEGATIONS]: 'בוצעו יותר מדי שינויי נציג בזמן קצר. נסו שוב בעוד דקה.',
}

/** Where the contract promises a Hebrew `message` for the user. */
export const CODES_WITH_SERVER_MESSAGE = [
  ERROR_CODES.VALIDATION_FAILED, ERROR_CODES.VOTING_NOT_STARTED, ERROR_CODES.VOTING_ENDED,
  ERROR_CODES.TOO_MANY_VOTES, ERROR_CODES.TOO_MANY_STREAMS,
]

// The general texts of these codes talk about logging in, or about no specific thing.
export const PROPOSAL_ERROR_MESSAGES = {
  [ERROR_CODES.VALIDATION_FAILED]: 'השרת לא קיבל את הבקשה. נא לבדוק את הפרטים ולנסות שוב.',
  [ERROR_CODES.TOO_MANY_ATTEMPTS]: 'פורסמו כמה הצעות בזמן קצר. נא להמתין דקה ולפרסם שוב.',
  [ERROR_CODES.NOT_FOUND]: 'ההצעה לא נמצאה.',
}

const VOTE_FAILED_MESSAGE = 'הבחירה לא נשמרה בגלל תקלה בשרת. נסו שוב בעוד רגע.'

// Voting is always answered in words about voting.
export const VOTE_ERROR_MESSAGES = {
  [ERROR_CODES.DATABASE]: VOTE_FAILED_MESSAGE,
  [ERROR_CODES.INTERNAL]: VOTE_FAILED_MESSAGE,
  [ERROR_CODES.VALIDATION_FAILED]: 'השרת לא קיבל את הבחירה. נסו שוב.',
  [ERROR_CODES.TOO_MANY_ATTEMPTS]: ERROR_MESSAGES[ERROR_CODES.TOO_MANY_VOTES], // From a proxy, without our code
  [ERROR_CODES.NOT_FOUND]: 'ההצעה לא נמצאה.',
}

export const VOTE_NETWORK_ERROR_MESSAGE = 'לא התקבלה תשובה מהשרת, וייתכן שהבחירה לא נשמרה. בדקו את החיבור ונסו שוב.'

const DELEGATION_FAILED_MESSAGE = 'לא הצלחנו לטפל בבקשה בגלל תקלה בשרת. נסו שוב בעוד רגע.'

// Choosing a delegate is answered in words about delegates.
export const DELEGATION_ERROR_MESSAGES = {
  [ERROR_CODES.DATABASE]: DELEGATION_FAILED_MESSAGE,
  [ERROR_CODES.INTERNAL]: DELEGATION_FAILED_MESSAGE,
  [ERROR_CODES.TOO_MANY_ATTEMPTS]: ERROR_MESSAGES[ERROR_CODES.TOO_MANY_DELEGATIONS], // From a proxy, without our code
  [ERROR_CODES.NOT_FOUND]: 'האצלת קול פתוחה רק לעובדי AirFlow שרשומים בקהילה.',
}

export const DELEGATION_NETWORK_ERROR_MESSAGE = 'לא התקבלה תשובה מהשרת, וייתכן שהשינוי לא נשמר. בדקו את החיבור ונסו שוב.'

export const NETWORK_ERROR_MESSAGE = 'אין חיבור לשרת. נא לבדוק שהשרת פועל ולנסות שוב.'

export function getErrorMessage(errorCode) {
  return ERROR_MESSAGES[errorCode] ?? ERROR_MESSAGES[ERROR_CODES.INTERNAL]
}
