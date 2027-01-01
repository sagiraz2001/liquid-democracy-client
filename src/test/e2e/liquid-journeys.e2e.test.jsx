// E2E-LD-01 to E2E-LD-16: whole journeys of liquid democracy, through the real screens, against a fake server with
// the real rules (liquidServer.js). `expectProposal` checks the arithmetic, the chart, the table, my vote and its
// path together at every step. The layout (scrollbars, overflow, movement) needs a real browser: jsdom has none.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { syncServerClock } from '../../utils/serverClock.js'
import { FakeEventSource } from '../fakeEventSource.js'
import { fail, renderApp } from '../helpers.jsx'
import { serveLiquid } from '../liquidServer.js'

const HOUR = 3600000
const TECH = 'הנדסה ותחזוקת מטוסים'
const person = (id, fullName, name, department = TECH) => ({ id, fullName, department, email: `${name}@airflow.co.il` })
const DANA = person(1, 'דנה לוי', 'dana')
const OMER = person(2, 'עומר כהן', 'omer')
const YAEL = person(3, 'יעל ישראלי', 'yael', 'מטה והנהלה')
const NOA = person(4, 'נועה לוי', 'noa')
const RINA = person(5, 'רינה אלון', 'rina')
const YOAV = person(6, 'יואב מזרחי', 'yoav1')
const OTHER_YOAV = person(7, 'יואב מזרחי', 'yoav2')
const DANNY = person(8, 'דני ברק', 'danny')

const PROPOSAL = 7
const TITLE = 'הוספת הסעה לקמפוס'
const PAGE = `/proposals/${PROPOSAL}`
const proposalAt = (opensIn = -HOUR, closesIn = HOUR) => ({ id: PROPOSAL, title: TITLE, opensAt: Date.now() + opensIn, closesAt: Date.now() + closesIn })

/** The browser belongs to `viewer`. `chosen` is a list of [member, delegate]. */
function start(viewer, members, { chosen = [], proposal = proposalAt(), path = PAGE } = {}) {
  const liquid = serveLiquid({
    viewer, members, proposals: [proposal], delegates: Object.fromEntries(chosen.map(([from, to]) => [from.id, to.id])),
  })
  return { ...liquid, ...renderApp(path) }
}

/** Only the date is fake. Everything else runs normally, so nothing happens between two steps of a test. */
const fakeDate = () => vi.useFakeTimers({ toFake: ['Date'] })
const jump = (ms) => vi.setSystemTime(Date.now() + ms)
const button = (name) => screen.getByRole('button', { name })
const findButton = (name) => screen.findByRole('button', { name })
const card = (title) => screen.getByRole('heading', { level: 2, name: title }).closest('section')
const ready = (title) => screen.findByRole('heading', { level: 2, name: title })
const nav = (name) => within(screen.getByRole('navigation', { name: 'ניווט ראשי' })).getByRole('link', { name })
const rowOf = ({ email }) => screen.getByText(email, { selector: 'li *' }).closest('li')
const chooseButton = (member) => within(rowOf(member)).getByRole('button', { name: new RegExp(`${member.email}$`) })
const statusCard = () => card('מצב ההאצלה שלי')

/** From the proposal to the delegation page and back, by the links. The app never reloads. */
async function openDelegation(user) {
  await user.click(nav('האצלת קול'))
  await ready('בחירה או החלפה של נציג')
}
async function backToProposal(user) {
  await user.click(nav('הצעות'))
  await user.click(await screen.findByRole('link', { name: TITLE }))
  await ready('הקול שלי')
}
async function switchTo(user, member) {
  await openDelegation(user)
  await user.click(chooseButton(member))
  await waitFor(() => expect(statusCard()).toHaveTextContent(member.email))
}
async function cancelDelegation(user) {
  await user.click(button('ביטול האצלה'))
  await user.click(await findButton('כן, לבטל'))
  await waitFor(() => expect(statusCard()).toHaveTextContent('כרגע את/ה מצביע/ה באופן עצמאי'))
}

/** What the results card shows, as numbers. */
function readResults() {
  const row = (key) => [...document.querySelector(`[data-row="${key}"]`).cells].slice(1).map((cell) => cell.textContent.trim())
  const numbers = (key) => row(key).map((text) => Number(text.replace('%', '')))
  const slice = (key) => document.querySelector(`[data-slice="${key}"]`)
  return { row, numbers, slice, chart: screen.getByRole('group', { name: 'תרשים תוצאות ההצבעה' }).parentElement }
}
const readPath = () => [...document.querySelectorAll('[data-vote-path] li')].map((node) => (
  `${node.querySelector('bdi').textContent}: ${node.querySelector('p:last-child').textContent}`
))

/**
 * Everything about one proposal at once. `votes` is "direct/delegated" for each side and the number that is not
 * counted, for example ['1/2', '1/0', 0]. `mine` is the status strip, and `path` the nodes of the diagram.
 */
async function expectProposal(votes, mine, path, explanation) {
  const [[forDirect, forDelegated], [againstDirect, againstDelegated]] = votes.slice(0, 2).map((side) => side.split('/').map(Number))
  const notCounted = votes[2]
  const [forTotal, againstTotal] = [forDirect + forDelegated, againstDirect + againstDelegated]
  const eligible = forTotal + againstTotal + notCounted
  const percent = (count) => Math.round((count / eligible) * 100)
  await waitFor(() => {
    const { row, numbers, slice, chart } = readResults()
    expect(numbers('FOR')).toEqual([forDirect, forDelegated, forTotal, percent(forTotal)])
    expect(numbers('AGAINST')).toEqual([againstDirect, againstDelegated, againstTotal, percent(againstTotal)])
    expect(row('NOT_COUNTED')).toEqual(['—', '—', String(notCounted), `${percent(notCounted)}%`])
    // The same rules on the numbers that the page itself shows.
    for (const key of ['FOR', 'AGAINST']) expect(numbers(key)[0] + numbers(key)[1]).toBe(numbers(key)[2])
    expect(numbers('FOR')[2] + numbers('AGAINST')[2] + numbers('NOT_COUNTED')[2]).toBe(eligible)
    for (const key of ['FOR', 'AGAINST', 'NOT_COUNTED']) {
      const [, , count, share] = numbers(key)
      expect(share).toBeGreaterThanOrEqual(0)
      expect(share).toBeLessThanOrEqual(100)
      expect(slice(key)).toHaveAccessibleName(expect.stringContaining(`: ${count} עובדי AirFlow, ${share}%`))
      const length = parseFloat(slice(key).style.strokeDasharray) / (2 * Math.PI * 80)
      expect(Math.abs(length - count / eligible)).toBeLessThan(0.02) // The gaps between the slices.
    }
    expect(chart).toHaveTextContent(`${forTotal + againstTotal} / ${eligible}`)
    expect(chart).toHaveTextContent(`${percent(forTotal + againstTotal)}% נספרו`)
    expect(screen.getByText(/^מתוך/)).toHaveTextContent(`מתוך ${eligible} עובדי AirFlow`)
    expect(document.querySelectorAll('[data-vote-strip]')).toHaveLength(1) // The earlier state has faded away.
    expect(document.querySelector('[data-vote-strip]')).toHaveTextContent(mine)
    expect(readPath()).toEqual(path)
    if (explanation) expect(card('הקול שלי')).toHaveTextContent(explanation)
  })
  const arrows = [...document.querySelectorAll('[data-arrow]')].map((arrow) => arrow.dataset.arrow)
  expect(arrows).toEqual(path.slice(1).map((node) => (node.includes('נעקף/ה') ? 'dashed' : 'solid')))
}
const ME = 'אתה: הקול שלך'
const decided = ({ fullName }, choice) => `${fullName}: הצביע/ה ${choice}`
const moved = ({ fullName }) => `${fullName}: לא הצביע/ה, הקול ממשיך`
const waiting = ({ fullName }) => `${fullName}: טרם הצביע/ה`
const skipped = ({ fullName }) => `${fullName}: נעקף/ה בהצעה זו`
const VIA = { FOR: 'הקול שלך נספר דרך נציג: בעד', AGAINST: 'הקול שלך נספר דרך נציג: נגד' }
const NOT_YET = 'הקול שלך טרם נספר'

let consoleError
beforeEach(() => {
  syncServerClock(new Date().toISOString())
  consoleError = vi.spyOn(console, 'error')
})
afterEach(() => {
  cleanup() // Before the check, so that one failure does not leave its page for the next test.
  vi.useRealTimers()
  expect(consoleError).not.toHaveBeenCalled()
  vi.restoreAllMocks()
})

describe('Changing a delegate while the voting is open', () => {
  const MEMBERS = [DANA, OMER, YAEL, NOA]

  it('E2E-LD-01 a switch moves my vote from For to Against', async () => {
    const { user, as, sent } = start(DANA, MEMBERS, { chosen: [[DANA, OMER]] })
    await ready('הקול שלי')
    await as(OMER).vote(PROPOSAL, 'FOR')
    await expectProposal(['1/1', '0/0', 2], VIA.FOR, [ME, decided(OMER, 'בעד')])
    await as(YAEL).vote(PROPOSAL, 'AGAINST')
    await expectProposal(['1/1', '1/0', 1], VIA.FOR, [ME, decided(OMER, 'בעד')])
    await switchTo(user, YAEL)
    await user.click(nav('הצעות'))
    expect(await screen.findByText('דרך נציג: נגד')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: TITLE }))
    await ready('הקול שלי')
    await expectProposal(['1/0', '1/1', 1], VIA.AGAINST, [ME, decided(YAEL, 'נגד')])
    expect(sent()).toEqual(['PUT /delegations/me'])
  })

  it('E2E-LD-02 a switch to somebody who has not voted: my vote waits', async () => {
    const { user, as } = start(DANA, MEMBERS, { chosen: [[DANA, OMER]] })
    await ready('הקול שלי')
    await as(OMER).vote(PROPOSAL, 'FOR')
    await expectProposal(['1/1', '0/0', 2], VIA.FOR, [ME, decided(OMER, 'בעד')])
    await switchTo(user, NOA)
    await backToProposal(user)
    await expectProposal(['1/0', '0/0', 3], NOT_YET, [ME, waiting(NOA)], 'אף אחד בשרשרת הנציגים שלך עדיין לא הצביע בהצעה זו.')
    await as(NOA).vote(PROPOSAL, 'AGAINST') // And counts the moment that she votes.
    await expectProposal(['1/0', '1/1', 1], VIA.AGAINST, [ME, decided(NOA, 'נגד')])
  })

  it('E2E-LD-03 a cancelled delegation takes my vote back, with a link to choose again', async () => {
    const { user, as } = start(DANA, MEMBERS, { chosen: [[DANA, OMER], [NOA, OMER]] })
    await ready('הקול שלי')
    await as(OMER).vote(PROPOSAL, 'FOR')
    await expectProposal(['1/2', '0/0', 1], VIA.FOR, [ME, decided(OMER, 'בעד')])
    await as(NOA).cancelDelegate() // Somebody else cancels: my page follows live.
    await expectProposal(['1/1', '0/0', 2], VIA.FOR, [ME, decided(OMER, 'בעד')])
    await as(DANA).cancelDelegate() // And so does my own change from another tab.
    await expectProposal(['1/0', '0/0', 3], NOT_YET, [], 'עדיין לא הצבעת בעצמך ואין לך נציג פעיל.')
    await as(DANA).choose(OMER)
    await openDelegation(user)
    await cancelDelegation(user)
    await backToProposal(user)
    await expectProposal(['1/0', '0/0', 3], NOT_YET, [], 'עדיין לא הצבעת בעצמך ואין לך נציג פעיל.')
    expect(within(card('הקול שלי')).getByRole('link', { name: 'עמוד האצלת הקול' })).toHaveAttribute('href', '/delegation')
  })

  it('E2E-LD-04 when a delegate in the middle switches, everybody behind moves together', async () => {
    // Dana → Omer → Yael, and Noa → Omer. Rina is on the other side.
    const { as } = start(DANA, [DANA, OMER, YAEL, NOA, RINA], { chosen: [[DANA, OMER], [OMER, YAEL], [NOA, OMER]] })
    await ready('הקול שלי')
    await as(YAEL).vote(PROPOSAL, 'FOR')
    await as(RINA).vote(PROPOSAL, 'AGAINST')
    await expectProposal(['1/3', '1/0', 0], VIA.FOR, [ME, moved(OMER), decided(YAEL, 'בעד')])
    const slices = [...document.querySelectorAll('[data-slice]')]
    await as(OMER).choose(RINA)
    await expectProposal(['1/0', '1/3', 0], VIA.AGAINST, [ME, moved(OMER), decided(RINA, 'נגד')])
    expect([...document.querySelectorAll('[data-slice]')]).toEqual(slices) // The chart moved, and was not drawn again.
  })
})

describe('A personal vote against a delegate', () => {
  it('E2E-LD-05 a vote in the middle of the chain stops it, and its cancellation restores it', async () => {
    const { as } = start(NOA, [NOA, OMER, YAEL], { chosen: [[NOA, OMER], [OMER, YAEL]] })
    await ready('הקול שלי')
    await as(YAEL).vote(PROPOSAL, 'FOR')
    const whole = [ME, moved(OMER), decided(YAEL, 'בעד')]
    await expectProposal(['1/2', '0/0', 0], VIA.FOR, whole)
    await as(OMER).vote(PROPOSAL, 'AGAINST')
    await expectProposal(
      ['1/0', '1/1', 0], VIA.AGAINST, [ME, decided(OMER, 'נגד'), skipped(YAEL)],
      'ההצבעה האישית של עומר כהן בהצעה זו גוברת על ההאצלה ליעל ישראלי — המסלול שלך נעצר אצל עומר כהן, והקול שלך נספר נגד.',
    )
    await as(OMER).cancelVote(PROPOSAL)
    await expectProposal(['1/2', '0/0', 0], VIA.FOR, whole)
  })

  it('E2E-LD-06 a switch during a personal vote changes nothing, until the personal vote is cancelled', async () => {
    const { user, as, sent } = start(DANA, [DANA, OMER, YAEL], { chosen: [[DANA, OMER]] })
    await ready('הקול שלי')
    await as(OMER).vote(PROPOSAL, 'FOR')
    await as(YAEL).vote(PROPOSAL, 'FOR')
    await user.click(button('נגד'))
    await expectProposal(['2/0', '1/0', 0], 'הצבעת ישירות: נגד', ['אתה: הצבעת נגד', skipped(OMER)])
    await switchTo(user, YAEL)
    await backToProposal(user)
    await expectProposal(['2/0', '1/0', 0], 'הצבעת ישירות: נגד', ['אתה: הצבעת נגד', skipped(YAEL)])
    await user.click(button('ביטול ההצבעה האישית'))
    await expectProposal(['2/1', '0/0', 0], VIA.FOR, [ME, decided(YAEL, 'בעד')])
    expect(sent()).toEqual([`PUT ${PAGE}/vote`, 'PUT /delegations/me', `DELETE ${PAGE}/vote`])
  })
})

describe('The four-member scenario of the assignment', () => {
  const FOUR = [DANNY, NOA, OMER, YAEL]

  it('E2E-LD-07 refuses the cycle, and shows the right table after every step', async () => {
    const { user, as, sent } = start(YAEL, FOUR, { chosen: [[NOA, OMER], [OMER, YAEL]], path: '/delegation' })
    await ready('בחירה או החלפה של נציג')
    await user.click(chooseButton(NOA))
    expect(await screen.findByRole('alert')).toHaveTextContent('יעל ישראלי ← נועה לוי ← עומר כהן ← יעל ישראלי. לא נבחר נציג.')
    expect(statusCard()).toHaveTextContent('כרגע את/ה מצביע/ה באופן עצמאי')
    await backToProposal(user)
    await expectProposal(['0/0', '0/0', 4], NOT_YET, [])
    await as(DANNY).vote(PROPOSAL, 'AGAINST')
    await expectProposal(['0/0', '1/0', 3], NOT_YET, [])
    await user.click(button('בעד'))
    await expectProposal(['1/2', '1/0', 0], 'הצבעת ישירות: בעד', [])
    await as(OMER).vote(PROPOSAL, 'AGAINST')
    await expectProposal(['1/0', '2/1', 0], 'הצבעת ישירות: בעד', [])
    await as(NOA).vote(PROPOSAL, 'FOR')
    await expectProposal(['2/0', '2/0', 0], 'הצבעת ישירות: בעד', [])
    await as(NOA).cancelVote(PROPOSAL)
    await expectProposal(['1/0', '2/1', 0], 'הצבעת ישירות: בעד', [])
    expect(sent()).toEqual(['PUT /delegations/me', `PUT ${PAGE}/vote`])
  })

  it("E2E-LD-07 Noa's own path through the same steps", async () => {
    const { user, as } = start(NOA, FOUR, { chosen: [[NOA, OMER], [OMER, YAEL]] })
    await ready('הקול שלי')
    await as(DANNY).vote(PROPOSAL, 'AGAINST')
    await expectProposal(['0/0', '1/0', 3], NOT_YET, [ME, waiting(OMER), waiting(YAEL)])
    await as(YAEL).vote(PROPOSAL, 'FOR')
    await expectProposal(['1/2', '1/0', 0], VIA.FOR, [ME, moved(OMER), decided(YAEL, 'בעד')])
    await as(OMER).vote(PROPOSAL, 'AGAINST')
    await expectProposal(['1/0', '2/1', 0], VIA.AGAINST, [ME, decided(OMER, 'נגד'), skipped(YAEL)])
    await user.click(button('בעד'))
    await expectProposal(['2/0', '2/0', 0], 'הצבעת ישירות: בעד', ['אתה: הצבעת בעד', skipped(OMER), skipped(YAEL)])
    await user.click(button('ביטול ההצבעה האישית'))
    await expectProposal(['1/0', '2/1', 0], VIA.AGAINST, [ME, decided(OMER, 'נגד'), skipped(YAEL)])
  })
})

describe('After the voting closes', () => {
  /** Votes of the four members that end 1 For and 3 Against, and then the clock passes the closing time. */
  async function closeWhileWatching() {
    fakeDate()
    const view = start(NOA, [DANNY, NOA, OMER, YAEL], { chosen: [[NOA, OMER], [OMER, YAEL]], proposal: proposalAt(-HOUR, 60000) })
    await ready('הקול שלי')
    await view.as(DANNY).vote(PROPOSAL, 'AGAINST')
    await view.as(YAEL).vote(PROPOSAL, 'FOR')
    await view.as(OMER).vote(PROPOSAL, 'AGAINST')
    await expectProposal(['1/0', '2/1', 0], VIA.AGAINST, [ME, decided(OMER, 'נגד'), skipped(YAEL)])
    expect(button('בעד')).toBeInTheDocument()
    jump(61000)
    await view.push() // The last event of the connection.
    return view
  }
  async function expectFrozen() {
    await expectProposal(['1/0', '2/1', 0], VIA.AGAINST, [ME, decided(OMER, 'נגד'), skipped(YAEL)], 'מועד ההצבעה הסתיים והקולות נעולים.')
    expect(screen.getByText('ההצעה נדחתה')).toBeInTheDocument()
    expect(screen.getByText('רוב קולות נגד (3 מול 1)')).toBeInTheDocument()
    expect(screen.getByText('תוצאה נעולה')).toBeInTheDocument()
  }

  it('E2E-LD-08 no later change of a delegation changes the result, my path or the dashboard', async () => {
    const { user, as, unmount } = await closeWhileWatching()
    await expectFrozen()
    await openDelegation(user)
    await cancelDelegation(user) // Allowed: it counts for other proposals.
    await as(OMER).cancelDelegate()
    await as(DANNY).choose(YAEL)
    await backToProposal(user)
    await expectFrozen()
    for (const path of [PAGE, '/']) { // A full refresh: a new app that remembers nothing.
      unmount()
      cleanup()
      renderApp(path)
      if (path === PAGE) {
        await ready('הקול שלי')
        await expectFrozen()
      } else {
        const link = await screen.findByRole('link', { name: TITLE })
        const proposalCard = link.closest('article')
        expect(proposalCard).toHaveTextContent('נדחתה')
        expect(proposalCard).toHaveTextContent('בעד 1 · נגד 3')
        expect(proposalCard).toHaveTextContent('דרך נציג: נגד')
      }
    }
  })

  it('E2E-LD-09 the buttons leave when the voting ends, and a late request changes nothing', async () => {
    const { as } = await closeWhileWatching()
    await expectFrozen()
    for (const name of ['בעד', 'נגד', 'ביטול ההצבעה האישית']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    expect(FakeEventSource.active).toHaveLength(0)
    expect((await as(NOA).vote(PROPOSAL, 'FOR')).errorCode).toBe(12)
    expect((await as(OMER).cancelVote(PROPOSAL)).errorCode).toBe(12)
    jump(HOUR)
    await expectFrozen()
  })

  it('E2E-LD-09 a press that arrives after the end is refused, and the page shows the final result', async () => {
    fakeDate()
    const { user, as, once } = start(DANA, [DANA, OMER], { chosen: [[DANA, OMER]] })
    await ready('הקול שלי')
    await as(OMER).vote(PROPOSAL, 'FOR')
    await expectProposal(['1/1', '0/0', 0], VIA.FOR, [ME, decided(OMER, 'בעד')])
    once('PUT', `${PAGE}/vote`, () => { // The voting ended while the request was on its way.
      jump(2 * HOUR)
      return fail(409, 12)
    })
    await user.click(button('נגד'))
    await expectProposal(['1/1', '0/0', 0], VIA.FOR, [ME, decided(OMER, 'בעד')], 'מועד ההצבעה הסתיים')
    expect(screen.queryByRole('button', { name: 'נגד' })).not.toBeInTheDocument()
  })

  it('E2E-LD-10 a member who registered later is not a part of the result', async () => {
    const liquid = serveLiquid({ viewer: RINA, members: [DANA, OMER], delegates: { [DANA.id]: OMER.id }, proposals: [proposalAt(-2 * HOUR, 300)] })
    await liquid.as(OMER).vote(PROPOSAL, 'FOR')
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 350)) })
    liquid.register(RINA)
    const { user } = renderApp('/')
    const link = await screen.findByRole('link', { name: TITLE })
    expect(link.closest('article')).toHaveTextContent('בעד 2 · נגד 0')
    expect(link.closest('article')).not.toHaveTextContent(/הצבעת|דרך נציג|טרם/)
    await user.click(link)
    await ready('הקול שלי')
    await expectProposal(['1/1', '0/0', 0], 'לא היית רשום/ה במועד ההצבעה', [], 'ההצבעה נסגרה לפני שנרשמת, ולכן הקול שלך אינו חלק מהתוצאות.')
    expect(screen.queryByRole('group', { name: 'בחירת ההצבעה' })).not.toBeInTheDocument()
  })
})

describe('Before the voting opens', () => {
  it('E2E-LD-11 a delegate who was chosen early counts from the first moment', async () => {
    fakeDate()
    const { user, as } = start(DANA, [DANA, OMER, YAEL], { proposal: proposalAt(60000, HOUR) })
    await ready('הקול שלי')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'בעד' })).not.toBeInTheDocument()
    expect((await as(OMER).vote(PROPOSAL, 'FOR')).errorCode).toBe(11)
    await switchTo(user, OMER)
    jump(59500)
    await backToProposal(user)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    jump(1000) // The page asks by itself when the time comes.
    await expectProposal(['0/0', '0/0', 3], NOT_YET, [ME, waiting(OMER)])
    await as(OMER).vote(PROPOSAL, 'FOR')
    await expectProposal(['1/1', '0/0', 1], VIA.FOR, [ME, decided(OMER, 'בעד')])
  })
})

describe('Live updates from other browsers', () => {
  it('E2E-LD-12 my page follows every action of my delegate, with no request of its own', async () => {
    const { as, server } = start(NOA, [NOA, OMER, YAEL], { chosen: [[NOA, OMER]] })
    await ready('הקול שלי')
    await FakeEventSource.opened()
    const [requests, connections] = [server.mock.calls.length, FakeEventSource.all.length]
    await as(OMER).vote(PROPOSAL, 'AGAINST')
    await expectProposal(['0/0', '1/1', 1], VIA.AGAINST, [ME, decided(OMER, 'נגד')])
    await as(OMER).vote(PROPOSAL, 'FOR')
    await expectProposal(['1/1', '0/0', 1], VIA.FOR, [ME, decided(OMER, 'בעד')])
    await as(OMER).cancelVote(PROPOSAL)
    await expectProposal(['0/0', '0/0', 3], NOT_YET, [ME, waiting(OMER)])
    expect(server.mock.calls).toHaveLength(requests)
    expect(FakeEventSource.all).toHaveLength(connections)
  })

  it('E2E-LD-13 an open list of my delegators follows every change', async () => {
    const { user, as } = start(YAEL, [YAEL, OMER, NOA, RINA], { chosen: [[RINA, YAEL]], path: '/delegation' })
    await ready('בחירה או החלפה של נציג')
    await user.click(button('צפייה ברשימת המאצילים (1)'))
    const dialog = await screen.findByRole('dialog')
    const names = () => within(dialog).getAllByRole('listitem').map((row) => row.querySelector('bdi').textContent)
    const expectPower = (direct, total, list) => waitFor(() => {
      expect(names()).toEqual(list)
      const numbers = [...document.querySelectorAll('.text-4xl')].map((number) => Number(number.textContent))
      expect(numbers).toEqual([direct, total])
    })
    await expectPower(1, 1, [RINA.fullName])
    await as(OMER).choose(YAEL)
    await expectPower(2, 2, [OMER.fullName, RINA.fullName])
    expect(dialog).not.toHaveTextContent('בשרשרת')
    await as(NOA).choose(OMER)
    await expectPower(2, 3, [OMER.fullName, RINA.fullName])
    await waitFor(() => expect(dialog).toHaveTextContent('+1 בשרשרת'))
    await as(OMER).cancelDelegate() // Noa leaves together with him.
    await expectPower(1, 1, [RINA.fullName])
    await waitFor(() => expect(dialog).not.toHaveTextContent('בשרשרת'))
    await as(RINA).cancelDelegate()
    await waitFor(() => expect(within(dialog).queryAllByRole('listitem')).toHaveLength(0))
    expect(await within(dialog).findByText('עדיין לא נבחרת כנציג על ידי עובדים אחרים ב-AirFlow.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBe(dialog)
  })
})

describe('Cycles, mistakes and errors', () => {
  it.each([
    ['two', [[OMER, DANA]], OMER, 'דנה לוי ← עומר כהן ← דנה לוי'],
    ['four', [[OMER, YAEL], [YAEL, NOA], [NOA, DANA]], OMER, 'דנה לוי ← עומר כהן ← יעל ישראלי ← נועה לוי ← דנה לוי'],
  ])('E2E-LD-14 refuses a cycle of %s, and keeps the earlier delegate', async (length, chosen, target, loop) => {
    const { user, sent } = start(DANA, [DANA, OMER, YAEL, NOA, RINA], { chosen: [...chosen, [DANA, RINA]], path: '/delegation' })
    await ready('בחירה או החלפה של נציג')
    const risky = chooseButton(target)
    expect(within(rowOf(target)).getByText('יוצר מעגל האצלה')).toHaveClass('rounded-full', 'border-0', 'cursor-default')
    // Quieter than the others, and still a control: text and border that pass, a pointer and a hover.
    expect(risky).toHaveClass('border-slate-soft', 'text-ink-muted', 'cursor-pointer', 'not-disabled:hover:bg-surface-hover')
    expect(risky).not.toHaveClass('shadow-control')
    expect(risky).toBeEnabled()
    await user.click(risky)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(`לא ניתן לבחור ב${target.fullName} כנציג/ה — בחירה זו יוצרת מעגל האצלה: ${loop}. הנציג הקודם שלך נשמר.`)
    expect(statusCard()).toHaveTextContent(RINA.email)
    expect(sent()).toEqual(['PUT /delegations/me'])
    await user.click(button('סגירת ההודעה'))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(document.body).not.toHaveFocus() // The keyboard keeps its place.
    expect(statusCard()).toHaveTextContent(RINA.email)
  })

  it('E2E-LD-14 a second refusal replaces the message without closing it', async () => {
    const { user } = start(DANA, [DANA, OMER, YAEL], { chosen: [[OMER, DANA], [YAEL, DANA]], path: '/delegation' })
    await ready('בחירה או החלפה של נציג')
    await user.click(chooseButton(OMER))
    await screen.findByText(/יוצרת מעגל/)
    await user.click(chooseButton(YAEL))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('לא ניתן לבחור ביעל ישראלי'))
  })

  it('E2E-LD-15 two fast presses send one request, everywhere', async () => {
    const { user, sent, once } = start(DANA, [DANA, OMER, YAEL], { path: '/delegation' })
    const slowly = (answer) => new Promise((resolve) => { setTimeout(() => resolve(answer()), 40) })
    await ready('בחירה או החלפה של נציג')
    once('PUT', '/delegations/me', slowly)
    await user.dblClick(chooseButton(OMER))
    await waitFor(() => expect(statusCard()).toHaveTextContent(OMER.email))
    await user.click(button('ביטול האצלה'))
    once('DELETE', '/delegations/me', slowly)
    await user.dblClick(await findButton('כן, לבטל'))
    await waitFor(() => expect(statusCard()).toHaveTextContent('כרגע את/ה מצביע/ה באופן עצמאי'))
    await backToProposal(user)
    for (const [name, method, strip] of [['בעד', 'PUT', 'הצבעת ישירות: בעד'], ['נגד', 'PUT', 'הצבעת ישירות: נגד'], ['ביטול ההצבעה האישית', 'DELETE', NOT_YET]]) {
      once(method, `${PAGE}/vote`, slowly)
      await user.dblClick(button(name))
      await waitFor(() => expect(document.querySelector('[data-vote-strip]')).toHaveTextContent(strip))
    }
    expect(sent()).toEqual(['PUT /delegations/me', 'DELETE /delegations/me', `PUT ${PAGE}/vote`, `PUT ${PAGE}/vote`, `DELETE ${PAGE}/vote`])
  })

  it.each([
    ['a server error', () => fail(500, 10), 'לא הצלחנו לטפל בבקשה בגלל תקלה בשרת. נסו שוב בעוד רגע.'],
    ['too many changes', () => fail(429, 18), 'בוצעו יותר מדי שינויי נציג בזמן קצר. נסו שוב בעוד דקה.'],
    ['no answer', () => Promise.reject(new TypeError('Failed to fetch')), 'לא התקבלה תשובה מהשרת'],
  ])('E2E-LD-15 after %s the next press works, for a delegate and for a vote', async (name, refuse, text) => {
    const { user, once } = start(DANA, [DANA, OMER], { path: '/delegation' })
    await ready('בחירה או החלפה של נציג')
    once('PUT', '/delegations/me', refuse)
    await user.click(chooseButton(OMER))
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(chooseButton(OMER)).not.toHaveAttribute('aria-disabled')
    await user.click(chooseButton(OMER))
    await waitFor(() => expect(statusCard()).toHaveTextContent(OMER.email))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    await backToProposal(user)
    once('PUT', `${PAGE}/vote`, () => (name === 'too many changes' ? fail(429, 13) : refuse()))
    await user.click(button('נגד'))
    expect((await screen.findByRole('alert')).textContent).toMatch(/[א-ת]/)
    expect(button('נגד')).not.toHaveAttribute('aria-disabled')
    await user.click(button('נגד'))
    await expectProposal(['0/0', '1/0', 1], 'הצבעת ישירות: נגד', ['אתה: הצבעת נגד', skipped(OMER)])
  })

  it.each(['PUT', 'DELETE'])('E2E-LD-15 a slow answer (%s) does not take the focus from somebody who is already typing', async (method) => {
    const { user, once } = start(DANA, [DANA, OMER, YAEL], { chosen: [[DANA, YAEL]], path: '/delegation' })
    await ready('בחירה או החלפה של נציג')
    let answer
    once(method, '/delegations/me', (normal) => new Promise((resolve) => { answer = () => resolve(normal()) }))
    if (method === 'PUT') {
      await user.click(chooseButton(OMER))
    } else {
      await user.click(button('ביטול האצלה'))
      await user.click(await findButton('כן, לבטל'))
    }
    const search = screen.getByRole('textbox', { name: 'חיפוש' })
    await user.type(search, 'עו')
    await act(async () => answer())
    await waitFor(() => expect(statusCard()).toHaveTextContent(method === 'PUT' ? OMER.email : 'כרגע את/ה מצביע/ה באופן עצמאי'))
    await user.keyboard('מר')
    expect(search).toHaveValue('עומר')
  })
})

describe('The list of colleagues', () => {
  it('E2E-LD-16 tells two people with one name apart, in the list and in the dialog', async () => {
    const { user } = start(DANA, [DANA, OMER, YOAV, OTHER_YOAV], { chosen: [[YOAV, DANA], [OTHER_YOAV, DANA]], path: '/delegation' })
    await ready('בחירה או החלפה של נציג')
    const list = screen.getByRole('list', { name: 'עובדי AirFlow' })
    expect(list).toHaveClass('scroll-slim')
    for (const member of [YOAV, OTHER_YOAV]) expect(within(list).getByText(member.email)).toHaveAttribute('dir', 'ltr')
    await user.type(screen.getByRole('textbox', { name: 'חיפוש' }), 'yoav2')
    expect(within(list).getAllByRole('listitem')).toHaveLength(1)
    await user.click(chooseButton(OTHER_YOAV))
    expect(await screen.findByRole('alert')).toHaveTextContent('דנה לוי ← יואב מזרחי ← דנה לוי')
    await user.click(button('צפייה ברשימת המאצילים (2)'))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('list')).toHaveClass('scroll-slim')
    for (const member of [YOAV, OTHER_YOAV]) expect(within(dialog).getByText(member.email)).toHaveAttribute('dir', 'ltr')
  })

  it('E2E-LD-16 a button keeps its name while it is busy', async () => {
    const { once } = start(DANA, [DANA, OMER], { path: '/delegation' })
    await ready('בחירה או החלפה של נציג')
    let answer
    once('PUT', '/delegations/me', (normal) => new Promise((resolve) => { answer = () => resolve(normal()) }))
    const choose = chooseButton(OMER)
    choose.focus()
    fireEvent.click(choose)
    await waitFor(() => expect(choose).toHaveAttribute('aria-busy', 'true'))
    expect(choose).toHaveTextContent(/^בחר כנציג$/)
    expect(choose.querySelector('.animate-spin')).toHaveClass('motion-reduce:animate-none')
    await act(async () => answer())
    await within(rowOf(OMER)).findByText('הנציג הנוכחי שלך')
    await waitFor(() => expect(within(rowOf(OMER)).queryByRole('button')).not.toBeInTheDocument())
    expect(rowOf(OMER)).toHaveFocus()
  })
})
