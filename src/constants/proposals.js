// Matches section 5 of ../liquid-democracy-server/docs/api-contract.md

export const TOPIC_LABELS = {
  COMPENSATION: 'תנאי עבודה ושכר',
  WELFARE: 'רווחה ואירועי חברה',
  OPERATIONS: 'תפעול וטיסות',
  SAFETY: 'בטיחות ונהלים',
  TECHNOLOGY: 'טכנולוגיה ומערכות',
  GENERAL: 'כללי',
}

/** A newer server may have a topic that this page does not know yet. */
export function getTopicLabel(topic) {
  return TOPIC_LABELS[topic] ?? 'נושא אחר'
}

/** The code of a Hebrew name, or '' when it is not a topic. */
export function getTopicByLabel(label) {
  return Object.keys(TOPIC_LABELS).find((topic) => TOPIC_LABELS[topic] === label) ?? ''
}

/** In the order of the server's list. `countKey` is the name in `counts`; `tone` is a Badge colour. */
export const STATUSES = [
  { value: 'OPEN', countKey: 'open', label: 'פתוחה', plural: 'פתוחות', tone: 'emerald', color: 'bg-emerald' },
  { value: 'SCHEDULED', countKey: 'scheduled', label: 'מתוכננת', plural: 'מתוכננות', tone: 'sky', color: 'bg-sky' },
  { value: 'CLOSED', countKey: 'closed', label: 'סגורה', plural: 'סגורות', tone: 'neutral', color: 'bg-field' },
]

export function getStatus(value) {
  return STATUSES.find((status) => status.value === value)
}
