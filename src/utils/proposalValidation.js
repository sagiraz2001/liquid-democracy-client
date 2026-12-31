// The only place with the rules of a new proposal. Like authValidation.js, this is quick feedback:
// the server checks again (ProposalService). Rules here may be stricter, but never looser.
import { TOPIC_LABELS } from '../constants/proposals.js'
import { DAY } from './dateFormat.js'

export const MIN_TITLE_LENGTH = 5
export const MAX_TITLE_LENGTH = 120
export const MIN_DESCRIPTION_LENGTH = 10
export const MAX_DESCRIPTION_LENGTH = 2000
const MINUTE = 60 * 1000
const PAST_TOLERANCE = MINUTE
const MIN_DURATION = MINUTE
const MAX_DURATION = 365 * DAY
/** The largest value of the date fields. It keeps the year at four digits. */
export const MAX_DATE_INPUT = '9997-12-31T23:59'

export const OPEN_NOW = 'now'
export const OPEN_LATER = 'later'
export const CUSTOM_DURATION = 'custom'

/** Quick choices for how long the proposal is open. */
export const DURATIONS = [
  { value: 'hour', label: 'עוד שעה', length: 60 * MINUTE },
  { value: 'day', label: '24 שעות', length: DAY },
  { value: 'threeDays', label: '3 ימים', length: 3 * DAY },
  { value: 'week', label: 'שבוע', length: 7 * DAY },
]

export const PROPOSAL_MESSAGES = {
  titleRequired: 'נא לכתוב כותרת.',
  titleTooShort: `הכותרת צריכה להכיל לפחות ${MIN_TITLE_LENGTH} תווים.`,
  titleTooLong: `הכותרת יכולה להכיל עד ${MAX_TITLE_LENGTH} תווים.`,
  descriptionRequired: 'נא לתאר את ההצעה.',
  descriptionTooShort: `התיאור צריך להכיל לפחות ${MIN_DESCRIPTION_LENGTH} תווים.`,
  descriptionTooLong: 'התיאור יכול להכיל עד 2,000 תווים.',
  characters: 'הטקסט מכיל תווים שאינם נתמכים. נא להקליד אותו מחדש.',
  topicRequired: 'נא לבחור נושא.',
  opensAtRequired: 'נא לבחור תאריך ושעה לפתיחה.',
  opensAtPast: 'מועד הפתיחה כבר עבר.',
  closesAtRequired: 'נא לבחור תאריך ושעה לסגירה.',
  closesAtTooEarly: 'הסגירה צריכה להיות לפחות דקה אחרי הפתיחה.',
  closesAtTooLate: 'הצעה יכולה להיות פתוחה עד 365 ימים.',
}

const DATE_TIME_INPUT = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/
const INVISIBLE_CHARACTERS = /\p{Cf}/gu // Such as a zero-width space
const BLANK_CHARACTERS = /[\p{Z}\u115F\u1160\u3164\uFFA0\u2800]/gu // Drawn as nothing or as a space
const COMBINING_MARKS = /\p{M}/gu
const FORBIDDEN_CHARACTERS = /[\p{Cc}\p{Cs}]/u // Control characters and broken emoji

/** The same cleaning as on the server, so the lengths here are the lengths it will count. */
export function cleanTitle(value) {
  return value.replace(BLANK_CHARACTERS, ' ').replace(INVISIBLE_CHARACTERS, '').trim()
}

/** Like cleanTitle, but line breaks are kept. */
export function cleanDescription(value) {
  return cleanTitle(value.replace(/\r\n?/g, '\n').replaceAll('\t', ' '))
}

/** Marks such as Hebrew vowels are drawn on a letter, so they do not count towards the minimum. */
function countLetters(text) {
  return text.replace(COMBINING_MARKS, '').length
}

export function validateTitle(value) {
  const title = cleanTitle(value)
  if (!title) return PROPOSAL_MESSAGES.titleRequired
  if (FORBIDDEN_CHARACTERS.test(title)) return PROPOSAL_MESSAGES.characters
  if (countLetters(title) < MIN_TITLE_LENGTH) return PROPOSAL_MESSAGES.titleTooShort
  if (title.length > MAX_TITLE_LENGTH) return PROPOSAL_MESSAGES.titleTooLong
  return ''
}

export function validateDescription(value) {
  const description = cleanDescription(value)
  if (!description) return PROPOSAL_MESSAGES.descriptionRequired
  if (FORBIDDEN_CHARACTERS.test(description.replaceAll('\n', ''))) return PROPOSAL_MESSAGES.characters
  if (countLetters(description) < MIN_DESCRIPTION_LENGTH) return PROPOSAL_MESSAGES.descriptionTooShort
  if (description.length > MAX_DESCRIPTION_LENGTH) return PROPOSAL_MESSAGES.descriptionTooLong
  return ''
}

/** Milliseconds of a datetime-local value, or null when it is empty, partial or out of range. */
function parseDateTimeInput(text) {
  if (!DATE_TIME_INPUT.test(text) || text > MAX_DATE_INPUT) return null
  const time = new Date(text).getTime()
  return Number.isNaN(time) ? null : time
}

/** When the proposal opens, or null while no valid time was chosen. A time just passed means now. */
export function getOpeningTime({ openMode, opensAt }, now) {
  if (openMode === OPEN_NOW) return now
  const time = parseDateTimeInput(opensAt)
  return time === null ? null : Math.max(time, now)
}

/** When the proposal closes, or null while it is not known. */
export function getClosingTime(values, now) {
  if (values.duration === CUSTOM_DURATION) return parseDateTimeInput(values.closesAt)
  const openingTime = getOpeningTime(values, now)
  const { length } = DURATIONS.find(({ value }) => value === values.duration)
  return openingTime === null ? null : openingTime + length
}

function validateOpening({ openMode, opensAt }, now) {
  if (openMode === OPEN_NOW) return ''
  const time = parseDateTimeInput(opensAt)
  if (time === null) return PROPOSAL_MESSAGES.opensAtRequired
  return time < now - PAST_TOLERANCE ? PROPOSAL_MESSAGES.opensAtPast : ''
}

function validateClosing(values, now) {
  if (values.duration !== CUSTOM_DURATION) return ''
  const closingTime = getClosingTime(values, now)
  const openingTime = getOpeningTime(values, now)
  if (closingTime === null) return PROPOSAL_MESSAGES.closesAtRequired
  if (openingTime === null) return '' // The opening time has its own message.
  if (closingTime < openingTime + MIN_DURATION) return PROPOSAL_MESSAGES.closesAtTooEarly
  return closingTime > openingTime + MAX_DURATION ? PROPOSAL_MESSAGES.closesAtTooLate : ''
}

/** One message per field, in screen order. `now` is the server's time in milliseconds. */
export function validateProposalForm(values, now) {
  return {
    title: validateTitle(values.title),
    description: validateDescription(values.description),
    topic: Object.hasOwn(TOPIC_LABELS, values.topic) ? '' : PROPOSAL_MESSAGES.topicRequired,
    opensAt: validateOpening(values, now),
    closesAt: validateClosing(values, now),
  }
}

/** The body of POST /proposals. Call it only with valid values. */
export function toProposalRequest(values, now) {
  const isOpenNow = values.openMode === OPEN_NOW
  return {
    title: cleanTitle(values.title),
    description: cleanDescription(values.description),
    topic: values.topic,
    openNow: isOpenNow,
    // The server uses its own clock for "now", so no time is sent.
    opensAt: isOpenNow ? null : new Date(getOpeningTime(values, now)).toISOString(),
    closesAt: new Date(getClosingTime(values, now)).toISOString(),
  }
}
