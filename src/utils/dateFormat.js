const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

const dateTimeFormat = new Intl.DateTimeFormat('he-IL', {
  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
})

/** A readable date and time in the time zone of the device. Accepts milliseconds or ISO text. */
export function formatDateTime(value) {
  return dateTimeFormat.format(new Date(value))
}

function countOf(amount, one, two, many) {
  if (amount === 1) return one
  return amount === 2 ? two : `${amount} ${many}`
}

/** From a day up: words, such as "3 ימים ו־4 שעות". Below a day: a clock, such as "02:14:09". */
export function formatDuration(milliseconds) {
  const left = Math.max(0, milliseconds)
  if (left >= DAY) {
    const days = countOf(Math.floor(left / DAY), 'יום', 'יומיים', 'ימים')
    const hours = Math.floor((left % DAY) / HOUR)
    if (hours === 0) return days
    const hoursText = countOf(hours, 'שעה', 'שעתיים', 'שעות')
    return `${days} ${hours > 2 ? 'ו־' : 'ו'}${hoursText}`
  }
  return [left / HOUR, (left % HOUR) / MINUTE, (left % MINUTE) / SECOND]
    .map((part) => String(Math.floor(part)).padStart(2, '0'))
    .join(':')
}

/** The text of a datetime-local field, which is always in the time zone of the device. */
export function toDateTimeInput(milliseconds) {
  const date = new Date(milliseconds)
  const pad = (number) => String(number).padStart(2, '0')
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
