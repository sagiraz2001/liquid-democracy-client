import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi, afterEach } from 'vitest'
import { TOPIC_LABELS, getTopicByLabel, getTopicLabel } from '../constants/proposals.js'
import { DAY, formatDuration, toDateTimeInput } from './dateFormat.js'
import {
  CUSTOM_DURATION, DURATIONS, OPEN_LATER, OPEN_NOW, PROPOSAL_MESSAGES as M,
  cleanDescription, cleanTitle, toProposalRequest, validateDescription, validateProposalForm, validateTitle,
} from './proposalValidation.js'
import { getServerTime, syncServerClock, useServerNow } from './serverClock.js'

const MINUTE = 60000
// A whole minute, because the date fields have no seconds.
const NOW = new Date('2027-01-10T12:00').getTime()
const VALID = {
  title: 'הארכת המנוחה', description: 'תיאור ארוך מספיק', topic: 'SAFETY',
  openMode: OPEN_NOW, opensAt: '', duration: 'week', closesAt: '',
}
const errorsOf = (changes) => validateProposalForm({ ...VALID, ...changes }, NOW)
const at = (offset) => toDateTimeInput(NOW + offset)

describe('proposal texts', () => {
  it.each([
    ['', M.titleRequired],
    ['   ', M.titleRequired],
    ['\u200B\u2060\u200F', M.titleRequired],
    ['\u3164\u2800\u00A0', M.titleRequired],
    ['אבגד', M.titleTooShort],
    ['אבגד\u200B\u200B', M.titleTooShort],
    ['אָבָג', M.titleTooShort], // Hebrew vowels do not count
    ['אבגדה', ''],
    ['  אבגדה  ', ''],
    ['א'.repeat(120), ''],
    ['א'.repeat(121), M.titleTooLong],
    ['כותרת\u0000רעה', M.characters],
    ['כותרת\nבשתי שורות', M.characters],
    ['כותרת \uD83D', M.characters],
    ['כותרת עם 🚀', ''],
    ["'; DROP TABLE proposals;--", ''],
    ['<script>alert(1)</script>', ''],
  ])('title %j', (title, message) => expect(validateTitle(title)).toBe(message))

  it.each([
    ['', M.descriptionRequired],
    ['\n\n\t ', M.descriptionRequired],
    ['א'.repeat(9), M.descriptionTooShort],
    ['א'.repeat(10), ''],
    ['שורה ראשונה\r\nשורה\tשנייה', ''],
    ['א'.repeat(2000), ''],
    ['א'.repeat(2001), M.descriptionTooLong],
    ['תיאור ארוך מספיק\u0007', M.characters],
  ])('description %j', (text, message) => expect(validateDescription(text)).toBe(message))

  it('cleans texts like the server does', () => {
    expect(cleanTitle(' א\u202Eב\u00A0ג\u200B ')).toBe('אב ג')
    expect(cleanDescription(' א\r\nב\rג\tד ')).toBe('א\nב\nג ד')
  })
})

describe('proposal topic and times', () => {
  it('accepts every topic of the contract and nothing else', () => {
    expect(Object.keys(TOPIC_LABELS)).toEqual(['COMPENSATION', 'WELFARE', 'OPERATIONS', 'SAFETY', 'TECHNOLOGY', 'GENERAL'])
    Object.entries(TOPIC_LABELS).forEach(([topic, label]) => {
      expect(errorsOf({ topic }).topic).toBe('')
      expect(getTopicByLabel(label)).toBe(topic)
    })
    for (const topic of ['', 'safety', 'toString', '__proto__']) expect(errorsOf({ topic }).topic).toBe(M.topicRequired)
    expect(getTopicLabel('NEW_TOPIC')).toBe('נושא אחר')
  })

  it.each([
    ['', M.opensAtRequired],
    ['2027-02', M.opensAtRequired],
    ['not a date', M.opensAtRequired],
    ['20270-01-01T10:00', M.opensAtRequired],
    [at(-2 * MINUTE), M.opensAtPast],
    [at(-MINUTE), ''], // The tolerance of the contract
    [at(0), ''],
    [at(DAY), ''],
  ])('opens at %j', (opensAt, message) => expect(errorsOf({ openMode: OPEN_LATER, opensAt }).opensAt).toBe(message))

  it.each([
    ['', M.closesAtRequired],
    [at(-DAY), M.closesAtTooEarly],
    [at(0), M.closesAtTooEarly],
    [at(MINUTE), ''],
    [at(365 * DAY), ''],
    [at(365 * DAY + MINUTE), M.closesAtTooLate],
  ])('closes at %j', (closesAt, message) => expect(errorsOf({ duration: CUSTOM_DURATION, closesAt }).closesAt).toBe(message))

  it('PFE-07 blocks a window shorter than a minute', () => {
    const values = { ...VALID, duration: CUSTOM_DURATION, closesAt: at(MINUTE) }
    expect(validateProposalForm(values, NOW + 30000).closesAt).toBe(M.closesAtTooEarly) // 30 seconds are left
    expect(validateProposalForm(values, NOW).closesAt).toBe('')
  })

  it('measures the open time from a scheduled opening', () => {
    const later = { openMode: OPEN_LATER, opensAt: at(DAY), duration: CUSTOM_DURATION }
    expect(errorsOf({ ...later, closesAt: at(DAY) }).closesAt).toBe(M.closesAtTooEarly)
    expect(errorsOf({ ...later, closesAt: at(DAY + MINUTE) }).closesAt).toBe('')
    expect(errorsOf({ ...later, opensAt: '', closesAt: at(DAY) }).closesAt).toBe('')
  })

  it.each(DURATIONS)('quick duration $value is valid and exact', ({ value, length }) => {
    const values = { ...VALID, duration: value }
    expect(Object.values(validateProposalForm(values, NOW)).join('')).toBe('')
    expect(Date.parse(toProposalRequest(values, NOW).closesAt) - NOW).toBe(length)
  })

  it('sends UTC times and only the six fields of the contract', () => {
    const values = { ...VALID, openMode: OPEN_LATER, opensAt: at(DAY), duration: CUSTOM_DURATION, closesAt: at(2 * DAY) }
    expect(toProposalRequest(values, NOW)).toEqual({
      title: VALID.title, description: VALID.description, topic: 'SAFETY', openNow: false,
      opensAt: new Date(NOW + DAY).toISOString(), closesAt: new Date(NOW + 2 * DAY).toISOString(),
    })
    expect(toProposalRequest(VALID, NOW)).toMatchObject({ openNow: true, opensAt: null })
  })
})

describe('time display', () => {
  afterEach(() => vi.useRealTimers())

  it.each([
    [-5, '00:00:00'], [0, '00:00:00'], [999, '00:00:00'], [1000, '00:00:01'], [DAY - 1000, '23:59:59'],
    [DAY, 'יום'], [DAY + 3600000, 'יום ושעה'], [2 * DAY + 7200000, 'יומיים ושעתיים'], [3 * DAY + 4 * 3600000, '3 ימים ו־4 שעות'],
  ])('duration of %i ms', (length, text) => expect(formatDuration(length)).toBe(text))

  it('renders without a React warning when a second passes in the middle of a render', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    let now = NOW
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => { now += 1000; return now })
    const { unmount } = renderHook(() => useServerNow())
    unmount()
    clock.mockRestore()
    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('follows the server clock when the device clock is wrong', () => {
    vi.useFakeTimers({ now: NOW })
    syncServerClock(new Date(NOW + 5 * MINUTE).toISOString())
    vi.advanceTimersByTime(1000)
    expect(getServerTime()).toBe(NOW + 5 * MINUTE + 1000)
    syncServerClock(new Date().toISOString())
  })
})
