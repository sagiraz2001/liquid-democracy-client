import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { mockServer, renderApp } from '../../test/helpers.jsx'
import { ROUTES, WAYPOINTS as RELAY_WAYPOINTS } from './relayData.js'

const INSTRUCTION = 'הצביעו על נקודה בתרשים כדי לראות לאן הקול מגיע'

const WAYPOINTS = [
  ['הקול שלך', ['voiceToDelegate', 'delegateToResult'],
    'הקול שלך עובר ישירות לנציג שבחרת — מסלול האצלה של נציג אחד.'],
  ['חבר צוות', ['memberToSub', 'subToDelegate', 'delegateToResult'],
    'חבר קהילה שהאציל לנציג שגם הוא בחר נציג — הקול זורם לאורך כל השרשרת.'],
  ['נציג משנה', ['subToDelegate', 'delegateToResult'],
    'גם נציג יכול לבחור נציג — אם לא הצביע בעצמו, הקולות שקיבל ממשיכים הלאה לנציג שלו.'],
  ['נציג', ['delegateToResult'],
    'מצביע בפועל ומביא איתו לתוצאה את הקול שלך ואת כל הקולות שהגיעו אליו בשרשרת.'],
  ['הצבעה אישית', ['direct'],
    'הצבעת בעצמך? הקול עוקף את הנציג ונספר ישירות עבורך בהצעה זו בלבד.'],
  ['תוצאה', ['memberToSub', 'subToDelegate', 'voiceToDelegate', 'delegateToResult', 'direct'],
    'כל קול נספר פעם אחת לכל היותר — בהצבעה אישית, דרך נציג אחד, או דרך שרשרת נציגים.'],
]

const getWaypoint = (label) => screen.getByRole('img', { name: new RegExp(`^${label}:`) })
const getActiveRoutes = () => [...document.querySelectorAll('[data-state="active"]')].map((route) => route.dataset.route)

async function openLogin() {
  mockServer()
  const { user } = renderApp('/login')
  const caption = await screen.findByTestId('relay-caption')
  expect(caption).toHaveTextContent(INSTRUCTION)
  return { user, caption }
}

describe('relay diagram', () => {
  it.each(WAYPOINTS)('explains "%s" on hover and on keyboard focus', async (label, routes, text) => {
    const { user, caption } = await openLogin()

    await user.hover(getWaypoint(label))
    expect(getActiveRoutes()).toEqual(routes)
    await waitFor(() => expect(caption).toHaveTextContent(text))
    await user.unhover(getWaypoint(label))
    expect(getActiveRoutes()).toEqual([])
    await waitFor(() => expect(caption).toHaveTextContent(INSTRUCTION))

    fireEvent.focus(getWaypoint(label))
    expect(getActiveRoutes()).toEqual(routes)
    await waitFor(() => expect(caption).toHaveTextContent(text))
    fireEvent.blur(getWaypoint(label))
    expect(getActiveRoutes()).toEqual([])
  })

  it.each([
    ['נציג אחד, שרשרת שלמה', ['memberToSub', 'subToDelegate', 'delegateToResult'], 'חבר צוות ← נציג משנה ← נציג ← תוצאה'],
    ['ההצבעה האישית גוברת', ['direct'], 'הצבעה אישית ← תוצאה'],
  ])('the card "%s" lights up its path', async (title, routes, text) => {
    const { user, caption } = await openLogin()
    await user.hover(screen.getByText(title))
    expect(getActiveRoutes()).toEqual(routes)
    await waitFor(() => expect(caption).toHaveTextContent(text))
    await user.unhover(screen.getByText(title))
    expect(getActiveRoutes()).toEqual([])
  })

  it('has no waypoint without a label or an interaction', async () => {
    await openLogin()
    const nodes = [...document.querySelectorAll('[data-waypoint]')]
    expect(nodes).toHaveLength(WAYPOINTS.length)
    for (const node of nodes) {
      expect(node.querySelector('text')).not.toBeEmptyDOMElement()
      expect(node).toHaveAttribute('tabindex', '0')
    }
  })
})

describe('Flight Deck panel', () => {
  it('keeps the form first in the tab order and does not disturb it', async () => {
    const consoleError = vi.spyOn(console, 'error')
    const { user } = await openLogin()
    const email = screen.getByLabelText('אימייל')
    await user.type(email, 'dana@airflow.co.il')
    await user.hover(getWaypoint('תוצאה'))
    await user.hover(screen.getByText('ההצבעה האישית גוברת'))
    expect(email).toHaveFocus()
    expect(email).toHaveValue('dana@airflow.co.il')

    await user.tab()
    expect(screen.getByLabelText('סיסמה')).toHaveFocus()
    await user.tab() // Show password
    await user.tab()
    expect(screen.getByRole('button', { name: 'התחברות' })).toHaveFocus()
    await user.tab()
    expect(getWaypoint('הקול שלך')).toHaveFocus()
    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('connects every route to a waypoint at both ends', () => {
    const points = RELAY_WAYPOINTS.map(({ x, y }) => `${x} ${y}`)
    for (const { id, d } of ROUTES) {
      const [start] = d.slice(1).split('C')
      expect(points, id).toContain(start)
      expect(points, id).toContain(d.split(' ').slice(-2).join(' '))
    }
  })

  it('stays mounted, with one form at a time, when switching between login and register', async () => {
    const { user } = await openLogin()
    const panel = screen.getByRole('complementary')
    for (const [tab, field] of [['הרשמה', 'שם מלא'], ['התחברות', 'אימייל']]) {
      await user.click(screen.getByRole('link', { name: tab }))
      expect(await screen.findByLabelText(field)).toBeVisible()
      expect(document.querySelectorAll('form')).toHaveLength(1)
      expect(screen.getByRole('complementary')).toBe(panel)
    }
    expect(screen.queryByLabelText('שם מלא')).not.toBeInTheDocument()
  })

  it('shows the new label, without HUD-style text', async () => {
    await openLogin()
    expect(document.body).toHaveTextContent('AirFlow Relayהצבעות קהילה · AirFlow')
    expect(screen.getByRole('complementary')).not.toHaveTextContent('הצבעות קהילה')
    expect(document.body).not.toHaveTextContent('//')
  })
})
