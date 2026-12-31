// Content of the relay diagram on the auth screens. Everything flows right to left, like Hebrew.
// The three ways of voting form a wing whose nose is "תוצאה".

/**
 * `kind` sets the colour: single delegate (sky), chain of delegates (cyan), personal vote (amber).
 * `d` is always one cubic curve. `arrows` are the places on it (0 to 1) that get an arrowhead.
 */
export const ROUTES = [
  { id: 'memberToSub', kind: 'chain', d: 'M600 84C546 88 492 104 440 130', arrows: [0.5], delay: 0 },
  { id: 'subToDelegate', kind: 'chain', d: 'M440 130C380 160 316 204 262 250', arrows: [0.5], delay: 0.3 },
  { id: 'voiceToDelegate', kind: 'single', d: 'M552 250C460 250 360 250 262 250', arrows: [0.5], delay: 0.2 },
  { id: 'delegateToResult', kind: 'single', d: 'M262 250C200 250 140 250 72 250', arrows: [0.5], delay: 0.6 },
  { id: 'direct', kind: 'direct', d: 'M600 416C440 400 250 340 72 250', arrows: [0.3, 0.7], delay: 0.4 },
]

/** Faint surface between the routes, with the notch of a swept wing at "הקול שלך". */
export const WING = 'M600 84C546 88 492 104 440 130C380 160 316 204 262 250L72 250C250 340 440 400 600 416L552 250Z'

/** `routes` is the path from the waypoint to the result. It lights up together with the waypoint. */
export const WAYPOINTS = [
  {
    id: 'voice', kind: 'single', x: 552, y: 250, label: 'הקול שלך', labelY: 36,
    routes: ['voiceToDelegate', 'delegateToResult'],
    text: 'הקול שלך עובר ישירות לנציג שבחרת — מסלול האצלה של נציג אחד.',
  },
  {
    id: 'member', kind: 'chain', x: 600, y: 84, label: 'חבר צוות', labelY: -22,
    routes: ['memberToSub', 'subToDelegate', 'delegateToResult'],
    text: 'עמית ב־AirFlow שהאציל לנציג שגם הוא בחר נציג — הקול זורם לאורך כל השרשרת.',
  },
  {
    id: 'subDelegate', kind: 'chain', x: 440, y: 130, label: 'נציג משנה', labelX: -34, labelY: -20,
    routes: ['subToDelegate', 'delegateToResult'],
    text: 'גם נציג יכול לבחור נציג — אם לא הצביע בעצמו, הקולות שקיבל ממשיכים הלאה לנציג שלו.',
  },
  {
    id: 'delegate', kind: 'single', x: 262, y: 250, label: 'נציג', labelY: 36,
    routes: ['delegateToResult'],
    text: 'מצביע בפועל ומביא איתו לתוצאה את הקול שלך ואת כל הקולות שהגיעו אליו בשרשרת.',
  },
  {
    id: 'direct', kind: 'direct', x: 600, y: 416, label: 'הצבעה אישית', labelY: 36,
    routes: ['direct'],
    text: 'הצבעת בעצמך? הקול עוקף את הנציג ונספר ישירות עבורך בהצעה זו בלבד.',
  },
  {
    id: 'result', kind: 'single', x: 72, y: 250, label: 'תוצאה', labelY: -28,
    routes: ['memberToSub', 'subToDelegate', 'voiceToDelegate', 'delegateToResult', 'direct'],
    text: 'כל קול נספר פעם אחת לכל היותר — בהצבעה אישית, דרך נציג אחד, או דרך שרשרת נציגים.',
  },
]

/** The two cards under the diagram. Hovering one lights up a whole path. */
export const RULES = [
  {
    id: 'chainRule', routes: ['memberToSub', 'subToDelegate', 'delegateToResult'], title: 'נציג אחד, שרשרת שלמה',
    cardText: 'אם גם הנציג שלך בחר נציג, הקול ממשיך הלאה עד למי שמצביע.',
    text: 'חבר צוות ← נציג משנה ← נציג ← תוצאה. הקול ממשיך עד למי שהצביע בפועל.',
  },
  {
    id: 'overrideRule', routes: ['direct'], title: 'ההצבעה האישית גוברת',
    cardText: 'הצבעה בעצמך מחזירה אליך את הקול באותה הצעה בלבד.',
    text: 'הצבעה אישית ← תוצאה. ההצבעה שלך גוברת על כל שרשרת ההאצלה.',
  },
]

/** The waypoint or rule with this id, or undefined when nothing is highlighted. */
export function findHighlight(id) {
  return [...WAYPOINTS, ...RULES].find((item) => item.id === id)
}
