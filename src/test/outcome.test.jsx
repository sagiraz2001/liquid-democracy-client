// The verdict of a closed proposal: the rule itself, the strip on the proposal page and the dashboard badge.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { getProposalOutcome } from '../utils/results.js'
import { FakeEventSource } from './fakeEventSource.js'
import { USER, listReply, makeProposal, makeTally, mockServer, ok, renderApp } from './helpers.jsx'

const DAY = 86400000
const TIMES = { OPEN: {}, SCHEDULED: { opensIn: DAY, closesIn: 2 * DAY }, CLOSED: { opensIn: -3 * DAY, closesIn: -DAY } }
const CASES = [
  ['PASSED', 7, 3, 'ההצעה עברה', 'עברה', 'רוב קולות בעד (7 מול 3)', 'text-emerald-ink'],
  ['REJECTED', 2, 6, 'ההצעה נדחתה', 'נדחתה', 'רוב קולות נגד (6 מול 2)', 'text-rose'],
  ['TIE', 4, 4, 'תיקו — ההצעה לא עברה', 'תיקו', 'שוויון קולות בעד ונגד (4 מול 4)', 'text-ink-muted'],
  ['NO_VOTES', 0, 0, 'לא התקבלו קולות', 'ללא קולות', 'ההצעה נסגרה ללא הצבעות', 'text-ink-muted'],
]
const PILL_COLORS = { PASSED: 'text-emerald-ink', REJECTED: 'text-rose', TIE: 'text-ink', NO_VOTES: 'text-ink-muted' }
const ANY_VERDICT = /עברה|נדחתה|תיקו|לא התקבלו קולות|ללא קולות/

const make = (status, votesFor, votesAgainst, fields) => makeProposal({
  id: 7, ...TIMES[status], tally: makeTally({ votesFor, votesAgainst, isFinal: status === 'CLOSED' }), ...fields,
})

async function openPage(proposal) {
  mockServer({ '/auth/me': () => ok({ user: USER }), '/proposals/7': () => ok({ proposal, serverTime: new Date().toISOString() }) })
  renderApp('/proposals/7')
  await screen.findByText('הקול שלי')
}

describe('getProposalOutcome', () => {
  it.each(CASES)('%s for %i against %i', (key, forTotal, againstTotal, label, shortBadge, detail) => {
    expect(getProposalOutcome({ forTotal, againstTotal })).toEqual({ key, label, shortBadge, detail })
  })

  it('is decided by the totals, so delegated votes can change it', () => {
    expect(getProposalOutcome({ forDirect: 1, forTotal: 9, againstDirect: 5, againstTotal: 5 }).key).toBe('PASSED')
  })

  it('needs one vote more, whatever the size', () => {
    expect(getProposalOutcome({ forTotal: 501, againstTotal: 500 }).key).toBe('PASSED')
    expect(getProposalOutcome({ forTotal: 500, againstTotal: 501 }).key).toBe('REJECTED')
  })
})

describe('proposal page', () => {
  it.each(CASES)('shows the verdict %s above the chart', async (key, votesFor, votesAgainst, label, shortBadge, detail) => {
    await openPage(make('CLOSED', votesFor, votesAgainst))
    const strip = document.querySelector('[data-outcome]')
    expect(strip).toHaveAttribute('data-outcome', key)
    expect(within(strip).getByText(label)).toBeInTheDocument()
    expect(within(strip).getByText(detail)).toHaveClass('tabular-nums')
    expect(strip).toHaveClass('rounded-xl', 'cursor-default', 'border', 'border-hairline')
    expect(strip.className).not.toMatch(/hover:|shadow|emerald|rose/) // Only the pill has a color.
    const pill = within(strip).getByText(label)
    expect(pill).toHaveClass('rounded-full', 'border-0', 'shadow-none', 'cursor-default', PILL_COLORS[key])
    expect(strip.querySelectorAll('svg')).toHaveLength(1) // Only the question mark of the explanation.
    expect(strip.lastElementChild).toBe(within(strip).getByRole('button'))
    expect(strip.compareDocumentPosition(document.querySelector('[data-slice]'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it.each(['OPEN', 'SCHEDULED'])('never shows a verdict while it is %s', async (status) => {
    await openPage(make(status, status === 'OPEN' ? 9 : 0, 1))
    expect(document.querySelector('[data-outcome]')).toBeNull()
    expect(screen.getByRole('main')).not.toHaveTextContent(ANY_VERDICT)
  })

  it('explains the rule', async () => {
    await openPage(make('CLOSED', 7, 3))
    fireEvent.click(screen.getByRole('button', { name: 'הסבר: תוצאת ההצעה' }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('הצעה מתקבלת כאשר במועד הסגירה סך הקולות בעד גדול מסך הקולות נגד.')
  })

  it('reveals the verdict when the voting ends live, by the final numbers and with the same chart', async () => {
    await openPage(make('OPEN', 5, 4))
    await waitFor(() => expect(FakeEventSource.all).toHaveLength(1))
    const chart = document.querySelector('[data-slice]').ownerSVGElement
    const send = (status, votesFor, votesAgainst) => act(() => FakeEventSource.last.send({
      proposalId: 7, status, tally: makeTally({ votesFor, votesAgainst, isFinal: status === 'CLOSED' }), serverTime: new Date().toISOString(),
    }))
    send('OPEN', 8, 4)
    expect(document.querySelector('[data-outcome]')).toBeNull()
    send('CLOSED', 8, 9)
    expect(await screen.findByText('ההצעה נדחתה')).toBeInTheDocument()
    expect(screen.getByText('רוב קולות נגד (9 מול 8)').closest('[role="status"]')).not.toBeNull()
    expect(document.querySelector('[data-slice]').ownerSVGElement).toBe(chart)
  })
})

describe('personal vote strip', () => {
  const voted = (choice) => ({ myVote: { status: 'VOTED_DIRECT', choice } })
  it.each([
    ['OPEN', 'FOR', 'הצבעת ישירות: בעד', 'bg-emerald'],
    ['OPEN', 'AGAINST', 'הצבעת ישירות: נגד', 'bg-rose'],
    ['OPEN', null, 'הקול שלך טרם נספר', 'bg-ink-muted'],
    ['CLOSED', 'FOR', 'הצבעת בהצעה זו: בעד', 'bg-emerald'],
    ['CLOSED', 'AGAINST', 'הצבעת בהצעה זו: נגד', 'bg-rose'],
    ['CLOSED', null, 'לא הצבעת בהצעה זו', 'bg-ink-muted'],
  ])('%s, %s: a dot in the color of the vote and no icon', async (status, choice, title, color) => {
    await openPage(make(status, 5, 5, choice ? voted(choice) : {}))
    const strip = screen.getByText(title).closest('[data-vote-strip]')
    expect(strip.querySelector('[data-dot]')).toHaveClass('size-2', 'rounded-full', color)
    expect(strip.querySelector('svg')).toBeNull()
  })
})

describe('dashboard', () => {
  async function openDashboard(proposal) {
    mockServer({ '/auth/me': () => ok({ user: USER }), '/proposals': (options, url) => listReply([proposal], url) })
    renderApp('/')
    return (await screen.findByRole('link', { name: 'הצעה' })).closest('article')
  }

  it.each(CASES)('shows a flat badge for %s', async (key, votesFor, votesAgainst, label, shortBadge, detail, color) => {
    const card = await openDashboard(make('CLOSED', votesFor, votesAgainst, { title: 'הצעה' }))
    const badge = within(card).getByText(shortBadge)
    expect(badge).toHaveClass('rounded-full', 'border-0', 'shadow-none', 'cursor-default', color)
    expect(badge.className).not.toMatch(/hover:/)
    expect(card).not.toHaveTextContent('טרם נספרו קולות') // "Not yet" would be wrong after the closing.
  })

  it.each([['OPEN', 9], ['OPEN', 0], ['SCHEDULED', 0]])('shows no verdict on a card that is %s', async (status, votesFor) => {
    const card = await openDashboard(make(status, votesFor, 0, { title: 'הצעה' }))
    expect(card).not.toHaveTextContent(ANY_VERDICT)
    if (status === 'OPEN' && votesFor === 0) expect(card).toHaveTextContent('טרם נספרו קולות')
  })
})
