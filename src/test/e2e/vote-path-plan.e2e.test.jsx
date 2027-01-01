// The Stage 4 client test plan, part 2: the vote path, the results, the dashboard and the audits
// (DFE-08 to DFE-15, and parts of DFE-16 to DFE-20 and DFE-24). Part 1 is delegation-plan.e2e.test.jsx.
import { readFileSync, readdirSync } from 'node:fs'
import { Provider as TooltipProvider } from '@radix-ui/react-tooltip'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import VotePathDiagram from '../../components/voting/VotePathDiagram.jsx'
import { syncServerClock } from '../../utils/serverClock.js'
import { FakeEventSource } from '../fakeEventSource.js'
import { USER, callsTo, listReply, makeMyVote, makeProposal, makeTally, mockServer, ok, renderApp, step } from '../helpers.jsx'

const PATH = '/proposals/7'
const HOUR = 3600000
const me = (choice = null) => step(USER.id, USER.fullName, 'YOU', choice)
const delegated = (choice, path, fields = {}) => makeMyVote(choice, { status: 'VOTED_DELEGATED', path, ...fields })

/** The states of the plan. The names follow the chain: me → Omer → Yael. */
const VOTES = {
  chain: delegated('FOR', [me(), step(2, 'עומר כהן', 'FORWARDED'), step(3, 'יעל ישראלי', 'DECIDED', 'FOR')]),
  stopped: delegated('AGAINST', [me(), step(2, 'עומר כהן', 'DECIDED', 'AGAINST'), step(3, 'יעל ישראלי', 'BYPASSED')], { stoppedByOverride: true }),
  override: makeMyVote('FOR', { overrodeDelegation: true, path: [me('FOR'), step(2, 'עומר כהן', 'BYPASSED')] }),
  waiting: makeMyVote(null, { notCountedReason: 'CHAIN_NOT_VOTED', path: [me(), step(2, 'עומר כהן', 'NOT_VOTED'), step(3, 'יעל ישראלי', 'NOT_VOTED')] }),
  none: makeMyVote(),
  late: makeMyVote(null, { wasEligible: false, notCountedReason: 'REGISTERED_AFTER_CLOSE', path: [] }),
}
const TALLY = { votesFor: 4, delegatedFor: 3, votesAgainst: 2, delegatedAgainst: 1, eligibleVoters: 10 }
const now = () => new Date().toISOString()
const button = (name) => screen.getByRole('button', { name })
const card = () => screen.getByRole('heading', { level: 2, name: 'הקול שלי' }).closest('section')
const strip = () => card().querySelector('[data-vote-strip]')
const nodes = () => [...card().querySelectorAll('[data-vote-path] li')].map((node) => [node.dataset.role, node.textContent])
const arrows = () => [...card().querySelectorAll('[data-arrow]')].map((arrow) => arrow.dataset.arrow)
const cells = (key) => [...document.querySelector(`[data-row="${key}"]`).children].map((cell) => cell.textContent.trim())

async function openProposal(myVote, fields = {}, routes = {}) {
  const proposal = makeProposal({ id: 7, tally: makeTally(TALLY), myVote, ...fields })
  const server = mockServer({
    '/auth/me': () => ok({ user: USER }),
    [PATH]: () => ok({ proposal, serverTime: now() }),
    ...routes,
  })
  const view = renderApp(PATH)
  await screen.findByRole('heading', { level: 2, name: 'הקול שלי' })
  return { server, proposal, ...view }
}
const CLOSED = { closesIn: -HOUR, opensIn: -2 * HOUR, tally: makeTally({ ...TALLY, isFinal: true }) }

let consoleError
beforeEach(() => {
  syncServerClock(now())
  consoleError = vi.spyOn(console, 'error')
})
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled()
  expect(localStorage).toHaveLength(0)
  expect(sessionStorage).toHaveLength(0)
  vi.restoreAllMocks()
})

describe('The path of my vote, in an open proposal', () => {
  it('DFE-08 shows the whole chain to the one who decided', async () => {
    await openProposal(VOTES.chain)
    expect(strip()).toHaveTextContent('הקול שלך נספר דרך נציג: בעד')
    expect(strip()).toHaveClass('text-emerald-ink')
    expect(screen.getByRole('list', { name: 'המסלול של הקול שלי' })).toBeInTheDocument()
    expect(nodes()).toEqual([
      ['YOU', 'אתההקול שלך'], ['FORWARDED', 'עומר כהןלא הצביע/ה, הקול ממשיך'], ['DECIDED', 'יעל ישראליהצביע/ה בעד'],
    ])
    expect(arrows()).toEqual(['solid', 'solid'])
    expect(card()).toHaveTextContent('רוצה להכריע בעצמך? הצבעה אישית תגבר על הנציג בהצעה זו בלבד.')
    for (const choice of ['בעד', 'נגד']) expect(button(choice)).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('button', { name: 'ביטול ההצבעה האישית' })).not.toBeInTheDocument()
  })

  it('DFE-09 explains why the path stopped before its end', async () => {
    await openProposal(VOTES.stopped)
    expect(strip()).toHaveTextContent('הקול שלך נספר דרך נציג: נגד')
    expect(strip()).toHaveClass('text-rose')
    expect(nodes()).toEqual([['YOU', 'אתההקול שלך'], ['DECIDED', 'עומר כהןהצביע/ה נגד'], ['BYPASSED', 'יעל ישראלינעקף/ה בהצעה זו']])
    expect(arrows()).toEqual(['solid', 'dashed'])
    expect(card()).toHaveTextContent('ההצבעה האישית של עומר כהן בהצעה זו גוברת על ההאצלה ליעל ישראלי — המסלול שלך נעצר אצל עומר כהן, והקול שלך נספר נגד.')
  })

  it('DFE-10 a personal vote bypasses the delegate, and cancelling gives the vote back', async () => {
    let myVote = VOTES.chain
    const answer = () => ({ proposalId: 7, status: 'OPEN', tally: makeTally(TALLY), myVote, serverTime: now() })
    const { user, server } = await openProposal(myVote, {}, {
      [`${PATH}/vote`]: ({ method }) => {
        myVote = method === 'PUT' ? VOTES.override : VOTES.chain
        return ok(answer())
      },
    })
    // The same choice as the delegate's is still a new, personal vote.
    await user.click(button('בעד'))
    await waitFor(() => expect(strip()).toHaveTextContent('הצבעת ישירות: בעד'))
    expect(nodes()).toEqual([['YOU', 'אתההצבעת בעד'], ['BYPASSED', 'עומר כהןנעקף/ה בהצעה זו']])
    expect(arrows()).toEqual(['dashed'])
    expect(card()).toHaveTextContent('הצבעה אישית תמיד גוברת על בחירת הנציג, בהצעה זו בלבד. בהצעות אחרות עומר כהן ממשיך/ה לייצג אותך.')
    expect(button('בעד')).toHaveAttribute('aria-pressed', 'true')
    await user.click(button('הסבר: ביטול ההצבעה האישית'))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('ביטול ההצבעה האישית יחזיר את קולך אוטומטית לנציג שלך בהצעה זו.')
    await user.click(button('ביטול ההצבעה האישית'))
    await waitFor(() => expect(strip()).toHaveTextContent('הקול שלך נספר דרך נציג: בעד'))
    expect(await screen.findByText('ההצבעה האישית בוטלה, והקול חזר לנציג שלך.')).toBeInTheDocument()
    expect(callsTo(server, `${PATH}/vote`).map(([, { method }]) => method)).toEqual(['PUT', 'DELETE'])
  })

  it('DFE-11 nobody in the chain voted yet: says what can be done, with a link', async () => {
    const { user } = await openProposal(VOTES.waiting, {}, {
      '/delegations/me': () => new Promise(() => {}), '/delegations/candidates': () => new Promise(() => {}),
    })
    expect(strip()).toHaveTextContent('הקול שלך טרם נספר')
    expect(nodes()).toEqual([['YOU', 'אתההקול שלך'], ['NOT_VOTED', 'עומר כהןטרם הצביע/ה'], ['NOT_VOTED', 'יעל ישראליטרם הצביע/ה']])
    expect(card()).toHaveTextContent('אף אחד בשרשרת הנציגים שלך עדיין לא הצביע בהצעה זו. ניתן להמתין לנציג, להצביע בעצמך למטה, או להחליף נציג בעמוד האצלת הקול.')
    await user.click(screen.getByRole('link', { name: 'עמוד האצלת הקול' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/delegation')
  })

  it('DFE-11 no delegate: no diagram, and a link to choose one', async () => {
    await openProposal(VOTES.none)
    expect(strip()).toHaveTextContent('עדיין לא הצבעת בעצמך ואין לך נציג פעיל. ניתן להצביע בעד או נגד למטה, או לבחור נציג קבוע בעמוד האצלת הקול.')
    expect(nodes()).toEqual([])
    expect(within(card()).getByRole('link', { name: 'עמוד האצלת הקול' })).toHaveAttribute('href', '/delegation')
  })
})

describe('DFE-12 a closed proposal is a fixed record', () => {
  it.each([
    ['chain', 'הקול שלך נספר דרך נציג: בעד', 'הקול שלך נספר יחד עם ההצבעה של יעל ישראלי.', 3],
    ['override', 'הצבעת בהצעה זו: בעד', 'ההצבעה האישית שלך גברה על בחירת הנציג בהצעה זו.', 2],
    ['waiting', 'לא הצבעת בהצעה זו', 'אף אחד בשרשרת הנציגים שלך לא הצביע עד מועד הסגירה, ולכן הקול שלך לא נספר.', 3],
    ['none', 'לא הצבעת בהצעה זו', 'לא הצבעת ולא היה לך נציג במועד הסגירה, ולכן הקול שלך לא נספר.', 0],
    ['late', 'לא היית רשום/ה במועד ההצבעה', 'ההצבעה נסגרה לפני שנרשמת, ולכן הקול שלך אינו חלק מהתוצאות.', 0],
  ])('DFE-12 %s', async (name, title, text, nodeCount) => {
    await openProposal(VOTES[name], CLOSED)
    expect(strip()).toHaveTextContent(title)
    expect(card()).toHaveTextContent(text)
    expect(nodes()).toHaveLength(nodeCount)
    expect(card()).not.toHaveTextContent('טרם')
    expect(within(card()).queryByRole('link')).not.toBeInTheDocument()
    expect(within(card()).queryByRole('button', { name: /^(בעד|נגד|ביטול)/ })).not.toBeInTheDocument()
    expect(FakeEventSource.all).toHaveLength(0)
  })

  it('DFE-12 a proposal that closed before delegation existed has no path', async () => {
    await openProposal(makeMyVote('FOR', { path: [] }), CLOSED)
    expect(strip()).toHaveTextContent('הצבעת בהצעה זו: בעד')
    expect(nodes()).toEqual([])
  })
})

describe('Results', () => {
  it('DFE-13 separates personal votes from delegated ones', async () => {
    const { user } = await openProposal(VOTES.chain)
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent.trim())
    expect(headers).toEqual(['אפשרות', 'בעצמם', 'דרך האצלה', 'סך הכול', 'אחוז מעובדי AirFlow'])
    expect(cells('FOR')).toEqual(['בעד', '1', '3', '4', '40%'])
    expect(cells('AGAINST')).toEqual(['נגד', '1', '1', '2', '20%'])
    expect(cells('NOT_COUNTED')).toEqual(['טרם נספרו', '—', '—', '4', '40%'])
    await user.click(button('הסבר: דרך האצלה'))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('קולות של עובדי AirFlow שזרמו לצד זה דרך נציג או שרשרת האצלה.')
  })

  it('DFE-14 one live event updates the results and my path, in the same chart', async () => {
    const { server } = await openProposal(VOTES.chain)
    await FakeEventSource.opened()
    act(() => FakeEventSource.last.connect())
    const slice = document.querySelector('[data-slice="FOR"]')
    const before = callsTo(server, PATH).length
    act(() => FakeEventSource.last.send({
      proposalId: 7, status: 'OPEN', myVote: VOTES.stopped, serverTime: now(),
      tally: makeTally({ votesFor: 1, votesAgainst: 5, delegatedAgainst: 4, eligibleVoters: 10 }),
    }))
    await waitFor(() => expect(cells('AGAINST')).toEqual(['נגד', '1', '4', '5', '50%']))
    await waitFor(() => expect(strip()).toHaveTextContent('הקול שלך נספר דרך נציג: נגד'))
    expect(nodes()[1]).toEqual(['DECIDED', 'עומר כהןהצביע/ה נגד'])
    expect(document.querySelector('[data-slice="FOR"]')).toBe(slice)
    expect(callsTo(server, PATH)).toHaveLength(before)
  })

  it('DFE-14 an event that changes nothing of mine does not touch my card', async () => {
    await openProposal(VOTES.chain)
    await FakeEventSource.opened()
    act(() => FakeEventSource.last.connect())
    const mine = strip()
    act(() => FakeEventSource.last.send({
      proposalId: 7, status: 'OPEN', myVote: structuredClone(VOTES.chain), serverTime: now(), tally: makeTally({ ...TALLY, votesAgainst: 3 }),
    }))
    await waitFor(() => expect(cells('AGAINST')[3]).toBe('3'))
    expect(strip()).toBe(mine)
  })
})

it('DFE-15 the dashboard says how each vote counts', async () => {
  const list = [
    ['chain', {}, 'דרך נציג: בעד'], ['stopped', {}, 'דרך נציג: נגד'], ['override', {}, 'הצבעת: בעד'],
    ['waiting', {}, 'טרם נספר'], ['none', {}, 'טרם הצבעת'], ['chain', CLOSED, 'דרך נציג: בעד'],
    ['waiting', { opensIn: HOUR, closesIn: 2 * HOUR }, null],
  ]
  const proposals = list.map(([name, fields], index) => (
    makeProposal({ id: index + 1, title: `הצעה ${index + 1}`, tally: makeTally(TALLY), myVote: VOTES[name], ...fields })
  ))
  mockServer({ '/auth/me': () => ok({ user: USER }), '/proposals': (options, url) => listReply(proposals, url) })
  renderApp('/')
  await screen.findByText('הצעה 1')
  const pillTexts = ['דרך נציג: בעד', 'דרך נציג: נגד', 'הצבעת: בעד', 'טרם נספר', 'טרם הצבעת']
  list.forEach(([, , text], index) => {
    const article = screen.getByText(`הצעה ${index + 1}`).closest('article')
    for (const pill of pillTexts) expect(Boolean(within(article).queryByText(pill)), `${index + 1}: ${pill}`).toBe(pill === text)
  })
  expect(FakeEventSource.all).toHaveLength(0)
})

describe('Audits', () => {
  it('DFE-17 the diagram is read-only: nothing to press, no shadow and no hover', () => {
    const { container } = render(<TooltipProvider><VotePathDiagram path={VOTES.stopped.path} isClosed={false} /></TooltipProvider>)
    const list = container.querySelector('ol')
    expect(list).toHaveClass('cursor-default')
    expect(list.querySelector('a, button, [tabindex]')).toBeNull()
    expect(list.innerHTML).not.toMatch(/hover:|shadow|cursor-pointer/)
  })

  const files = (folder) => readdirSync(folder, { recursive: true }).filter((file) => /\.jsx?$/.test(file) && !file.includes('.test.')).map((file) => `${folder}/${file}`)
  const ui = [...files('src/components'), ...files('src/pages'), ...files('src/hooks'), ...files('src/constants')]

  it('DFE-18 never shows technical words next to Hebrew text', () => {
    const word = '\\b(SSE|DFS|Cycle|Snapshot|EventSource|transitive|409|429)\\b'
    const jargon = new RegExp(`[א-ת].*${word}|${word}.*[א-ת]`, 'i')
    for (const file of ui) {
      for (const line of readFileSync(file, 'utf8').split('\n')) expect(line, file).not.toMatch(jargon)
    }
  })

  it('DFE-19 repeating animations stop for a reader who asked for less motion', () => {
    for (const file of ui) {
      for (const line of readFileSync(file, 'utf8').split('\n')) {
        if (/animate-(spin|live)/.test(line)) expect(line, file).toContain('motion-reduce:animate-none')
      }
    }
  })

  it('DFE-20 the path shows names only, also for an email sent by mistake', () => {
    const path = VOTES.chain.path.map((node) => ({ ...node, email: 'secret@airflow.co.il' }))
    const { container } = render(<TooltipProvider><VotePathDiagram path={path} isClosed={false} /></TooltipProvider>)
    expect(container).not.toHaveTextContent('@')
  })

  it('DFE-24 adds no graph or mobile library, and documents the stage for mobile', () => {
    const { dependencies, devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'))
    expect(Object.keys({ ...dependencies, ...devDependencies }).join(' ')).not.toMatch(/react-native|expo|flow|graph|cytoscape|d3|dagre|eventsource/i)
    const mobile = readFileSync('docs/mobile-readiness.md', 'utf8')
    for (const word of ['Stage 4', 'useDelegationStream', 'AppState', 'React Navigation', 'bottom sheet', 'VotePathDiagram']) expect(mobile).toContain(word)
  })
})
