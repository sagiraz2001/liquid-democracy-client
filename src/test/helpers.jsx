import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { vi } from 'vitest'
import App from '../App.jsx'

export const USER = { id: 1, email: 'dana@airflow.co.il', fullName: 'דנה לוי', department: 'מטה והנהלה' }
export const PASSWORD = 'AirFlow@2026'

export function reply(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}
export const ok = (payload = {}) => reply(200, { success: true, errorCode: null, ...payload })
export const fail = (status, errorCode) => reply(status, { success: false, errorCode })

/** Fake server. `overrides` maps a path to a function that returns a Response or a Promise of one. */
export function mockServer(overrides = {}) {
  const routes = {
    '/auth/me': () => fail(401, 8),
    '/auth/login': () => ok({ user: USER }),
    '/auth/register': () => ok({ user: USER }),
    '/auth/logout': () => ok(),
    '/get-system-info': () => ok({ teamName: 'sagi_noa_team' }),
    '/get-team-members': () => ok({ teamMembers: ['Sagi Raz', 'Noa Attali'] }),
    ...overrides,
  }
  const fetchMock = vi.fn(async (url) => routes[new URL(url).pathname]())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** The [url, options] pairs sent to one path. */
export function callsTo(fetchMock, path) {
  return fetchMock.mock.calls.filter(([url]) => new URL(url).pathname === path)
}
export function bodyOf([, options]) {
  return JSON.parse(options.body)
}

function LocationProbe() {
  const { pathname, search } = useLocation()
  return <output data-testid="location">{pathname + search}</output>
}

export function renderApp(path = '/') {
  const user = userEvent.setup()
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationProbe />
    </MemoryRouter>,
  )
  return { user, ...view }
}
