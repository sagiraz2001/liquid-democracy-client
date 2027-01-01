// The visual grammar: what can be pressed has corners, a border and a small shadow (or is quiet until
// hovered), and read-only information is a flat round pill. jsdom has no layout, so these check classes.
import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { USER, makeMyVote, makeProposal, makeTally, fail, mockServer, ok, listReply, renderApp } from './helpers.jsx'

const DAY = 86400000
const PROPOSALS = [
  makeProposal({ id: 1, title: 'פתוחה', topic: 'WELFARE', isMine: true, tally: makeTally({ votesFor: 2 }), myVote: makeMyVote('FOR') }),
  makeProposal({ id: 2, title: 'מתוכננת', opensIn: DAY, closesIn: 2 * DAY }),
  makeProposal({ id: 3, title: 'סגורה', opensIn: -3 * DAY, closesIn: -DAY, tally: makeTally({ votesAgainst: 2, isFinal: true }), myVote: makeMyVote('AGAINST') }),
]

async function open(path) {
  mockServer({
    '/auth/me': () => ok({ user: USER }),
    '/proposals': (options, url) => listReply(PROPOSALS, url),
    ...Object.fromEntries(PROPOSALS.map((proposal) => [`/proposals/${proposal.id}`, () => ok({ proposal, serverTime: new Date().toISOString() })])),
  })
  renderApp(path)
  await screen.findByRole('heading', { level: 1 })
}

function expectReadOnly(badge) {
  expect(badge).toHaveClass('rounded-full', 'border-0', 'shadow-none', 'cursor-default', 'select-none')
  expect(badge.className).not.toMatch(/hover:|active:|\bborder-(?!0)/)
  expect(badge.closest('button, a, [role="button"]')).toBeNull()
}

function expectControl(control) {
  expect(control.className).toMatch(/\brounded-(lg|xl)\b/)
  expect(control).not.toHaveClass('rounded-full')
  expect(control).toHaveClass('border', 'shadow-control')
}

describe('read-only badges', () => {
  it('are flat pills on the dashboard and in the top bar', async () => {
    await open('/')
    await screen.findByRole('link', { name: 'פתוחה' })
    const card = (name) => within(screen.getByRole('link', { name }).closest('article'))
    for (const text of ['רווחה ואירועי חברה', 'ההצעה שלי', 'הצבעת: בעד']) expectReadOnly(card('פתוחה').getByText(text))
    expectReadOnly(card('סגורה').getByText('הצבעת: נגד'))
  })

  it.each([[1, ['פתוחה', 'עדכון אוטומטי|שידור חי']], [2, ['מתוכננת']], [3, ['סגורה', 'תוצאה נעולה']]])('are flat pills on proposal %i', async (id, texts) => {
    await open(`/proposals/${id}`)
    await screen.findByText('הקול שלי')
    for (const text of texts) {
      const badges = screen.queryAllByText(new RegExp(`^(${text})$`), { selector: 'span' })
      if (!text.includes('|')) expect(badges).toHaveLength(1)
      badges.forEach(expectReadOnly)
    }
  })
})

describe('controls', () => {
  it('have corners, a border and a small shadow', async () => {
    await open('/')
    const filters = await screen.findByRole('group', { name: 'סינון לפי מצב' })
    within(filters).getAllByRole('button').forEach(expectControl)
    expectControl(screen.getByRole('button', { name: /^נושא/ }))
    expectControl(screen.getByRole('link', { name: 'הצעה חדשה' }))
  })

  it('include the vote buttons, while the strip above them has no border', async () => {
    await open('/proposals/1')
    const group = await screen.findByRole('group', { name: 'בחירת ההצבעה' })
    within(group).getAllByRole('button').forEach(expectControl)
    expect(screen.getByText('הצבעת ישירות: בעד').parentElement.parentElement.className).not.toMatch(/\bborder\b|shadow/)
  })

  it('that are quiet show a surface on hover, and cancelling a vote is rose', async () => {
    await open('/proposals/1')
    await screen.findByText('הקול שלי')
    for (const control of [
      screen.getByRole('button', { name: /^דנה לוי/ }), screen.getByRole('link', { name: 'חזרה להצעות' }), screen.getByRole('button', { name: 'הסבר: הקול שלי' }),
    ]) expect(control).toHaveClass('hover:bg-ink/7')
    for (const name of ['ביטול ההצבעה האישית', 'התנתקות']) expect(screen.getByRole('button', { name })).toHaveClass('hover:bg-rose/8', 'hover:text-rose')
  })

  it('make the topic list look clickable: border, surface, shadow and icons change on hover', async () => {
    await open('/')
    const trigger = await screen.findByRole('button', { name: /^נושא/ })
    expect(trigger).toHaveClass('cursor-pointer', 'not-disabled:hover:border-ink', 'not-disabled:hover:bg-surface-hover', 'after:shadow-control-hover', 'not-disabled:hover:after:opacity-100')
    const icons = trigger.querySelectorAll('svg')
    expect(icons).toHaveLength(2)
    icons.forEach((icon) => expect(icon).toHaveClass('group-hover:text-sky-ink'))
  })

  it.each(['/', '/proposals/new', '/proposals/1', '/login', '/register'])('all answer the mouse on %s', async (path) => {
    if (path === '/login' || path === '/register') {
      mockServer({ '/auth/me': () => fail(401, 8) })
      renderApp(path)
      await screen.findByRole('heading', { level: 1 })
    } else {
      await open(path)
    }
    if (path === '/') await screen.findByRole('link', { name: 'פתוחה' })
    if (path === '/proposals/1') await screen.findByText('הקול שלי')
    const controls = [...document.querySelectorAll('button, a, label:has(input[type="radio"])')]
      .filter((control) => control.getAttribute('aria-current') !== 'page') // The tab that is already open.
      .filter((control) => !control.closest('[aria-labelledby]:has(> [aria-pressed])')) // The status bar fades the other parts.
    expect(controls.length).toBeGreaterThan(2)
    controls.forEach((control) => expect(control.className, control.textContent).toMatch(/hover:/))
  })

  it.each(['/', '/proposals/new', '/proposals/1'])('are never round like a badge on %s', async (path) => {
    await open(path)
    document.querySelectorAll('button, a').forEach((control) => {
      expect(control).not.toHaveClass('rounded-full')
      // The one exception is the profile button, whose department badge is a part of what it opens.
      if (control.getAttribute('aria-haspopup') !== 'dialog') expect(control.querySelector('.select-none.rounded-full')).toBeNull()
    })
  })
})

describe('top bar', () => {
  it('opens the profile from one button with the name and department', async () => {
    await open('/')
    const profile = screen.getByRole('button', { name: /^דנה לוי/ })
    expect(profile).toHaveAccessibleName('דנה לוי מטה והנהלה')
    expect(profile.textContent).toBe('דנה לוי מטה והנהלה') // The full name, with no initials beside it.
    const badge = within(profile).getByText(USER.department).parentElement
    expect(badge).toHaveClass('rounded-full', 'border-0', 'shadow-none', 'cursor-pointer')
    fireEvent.click(badge)
    expect(await screen.findByRole('dialog')).toHaveTextContent(USER.email)
  })

  it('has a logo with no surface on hover, and a divider before logout', async () => {
    await open('/')
    const logo = screen.getByRole('link', { name: 'AirFlow Relay, לדף הראשי' })
    expect(logo).toHaveClass('hover:opacity-80', 'duration-150')
    expect(logo.className).not.toMatch(/bg-/)
    expect(document.querySelector('header [data-divider]').nextElementSibling).toBe(screen.getByRole('button', { name: 'התנתקות' }))
  })
})
