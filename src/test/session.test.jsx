import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PASSWORD, USER, callsTo, fail, mockServer, ok, renderApp, visitedPaths } from './helpers.jsx'

const location = () => screen.getByTestId('location')

describe('cookie and storage security', () => {
  it('sends credentials on every auth call and stores nothing in the browser', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const server = mockServer()
    const { user } = renderApp('/login')

    // Login, logout, register: the whole lifecycle in one session.
    await user.type(await screen.findByLabelText('אימייל'), USER.email)
    await user.type(screen.getByLabelText('סיסמה'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'התחברות' }))
    await user.click(await screen.findByRole('button', { name: 'התנתקות' }))

    await user.click(await screen.findByRole('link', { name: 'הרשמה' }))
    await user.type(await screen.findByLabelText('שם מלא'), USER.fullName)
    await user.type(screen.getByLabelText('אימייל'), USER.email)
    await user.type(screen.getByLabelText(/^סיסמה/), PASSWORD)
    await user.type(screen.getByLabelText('אימות סיסמה'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'יצירת חשבון' }))
    await screen.findByRole('heading', { name: /שלום/ })

    for (const path of ['/auth/me', '/auth/login', '/auth/logout', '/auth/register']) {
      const calls = callsTo(server, path)
      expect(calls, path).toHaveLength(1)
      expect(calls[0][1].credentials, path).toBe('include')
    }
    await waitFor(() => expect(callsTo(server, '/get-system-info')[0][1].credentials).toBe('include'))
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
    expect(setItem).not.toHaveBeenCalled()
    setItem.mockRestore()
  })
})

describe('refresh persistence', () => {
  it('shows the loading screen first and keeps the user logged in', async () => {
    let answerMe
    const server = mockServer({ '/auth/me': () => new Promise((resolve) => { answerMe = resolve }) })
    renderApp('/')

    expect(screen.getByText('טוענים את AirFlow Relay…')).toBeInTheDocument()
    expect(screen.queryByLabelText('אימייל')).not.toBeInTheDocument()
    expect(location()).toHaveTextContent(/^\/$/)
    expect(callsTo(server, '/auth/me')).toHaveLength(1)

    answerMe(ok({ user: USER }))
    expect(await screen.findByRole('heading', { name: 'שלום, דנה לוי' })).toBeInTheDocument()
    expect(location()).toHaveTextContent(/^\/$/)
  })

  it('redirects to /login on 401 with code 8', async () => {
    mockServer()
    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'כניסה למערכת' })).toBeInTheDocument()
    expect(location()).toHaveTextContent('/login')
  })

  it('offers a retry instead of /login when the server is unreachable', async () => {
    let isDown = true
    mockServer({
      '/auth/me': () => {
        if (isDown) throw new TypeError('Failed to fetch')
        return ok({ user: USER })
      },
    })
    const { user } = renderApp('/')
    expect(await screen.findByText(/אין חיבור לשרת/)).toBeInTheDocument()
    expect(location()).toHaveTextContent(/^\/$/)

    isDown = false
    await user.click(screen.getByRole('button', { name: 'ניסיון נוסף' }))
    expect(await screen.findByRole('heading', { name: /שלום/ })).toBeInTheDocument()
  })

  it('sends unknown paths to the dashboard', async () => {
    mockServer({ '/auth/me': () => ok({ user: USER }) })
    renderApp('/no-such-page')
    await screen.findByRole('heading', { name: /שלום/ })
    expect(location()).toHaveTextContent(/^\/$/)
  })
})

describe('logout', () => {
  it('clears the user when the session has already expired', async () => {
    mockServer({ '/auth/me': () => ok({ user: USER }), '/auth/logout': () => fail(401, 8) })
    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'התנתקות' }))
    expect(await screen.findByRole('heading', { name: 'כניסה למערכת' })).toBeInTheDocument()
    expect(await screen.findByText('התנתקתם מהמערכת.')).toBeInTheDocument()
  })

  it('does not claim success when the server could not revoke the session', async () => {
    mockServer({
      '/auth/me': () => ok({ user: USER }),
      '/auth/logout': () => { throw new TypeError('Failed to fetch') },
    })
    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'התנתקות' }))
    expect(await screen.findByText(/ההתנתקות נכשלה/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /שלום/ })).toBeInTheDocument()
  })
})

describe('open redirect after login', () => {
  it.each(['https://evil.com', '//evil.com', 'javascript:alert(1)'])('ignores returnTo=%s', async (target) => {
    mockServer({ '/auth/me': () => ok({ user: USER }) })
    renderApp(`/login?returnTo=${encodeURIComponent(target)}`)
    await screen.findByRole('heading', { name: /שלום/ })
    expect([...new Set(visitedPaths)]).toEqual(['/login', '/'])
  })
})

describe('XSS', () => {
  const PAYLOAD = '<img src=x onerror=alert(1)>'

  it('shows a malicious name and department as plain text', async () => {
    mockServer({ '/auth/me': () => ok({ user: { ...USER, fullName: PAYLOAD, department: PAYLOAD } }) })
    const { user } = renderApp('/')
    expect(await screen.findByRole('heading', { name: `שלום, ${PAYLOAD}` })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: new RegExp('^<img') }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent(PAYLOAD)
    expect(document.querySelector('img[onerror], img[src="x"]')).toBeNull()
  })

  it('speaks to AirFlow employees, never to a generic community', () => {
    const files = readdirSync('src', { recursive: true }).filter((file) => /\.jsx?$/.test(file) && !file.includes('.test.'))
    for (const file of files) expect(readFileSync(`src/${file}`, 'utf8'), file).not.toMatch(/הקהילה|חבר(י|ת|ות)? קהילה/)
  })

  it('has no raw HTML injection, web storage or hard navigation in the source code', () => {
    const banned = /dangerouslySetInnerHTML|innerHTML|localStorage|sessionStorage|console\.|document\.cookie|\beval\(|new Function|document\.write|window\.location\.(href\s*=|reload|assign|replace)|<select/
    const files = readdirSync('src', { recursive: true })
      .filter((file) => /\.jsx?$/.test(file) && !file.startsWith('test') && !file.includes('.test.'))
    expect(files.length).toBeGreaterThan(20)
    for (const file of files) {
      expect(readFileSync(join('src', file), 'utf8'), file).not.toMatch(banned)
    }
  })
})
