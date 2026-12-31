import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authApi } from '../api/apiClient.js'
import { getSafeRedirect } from '../utils/safeRedirect.js'
import { fail, googlePromise, mockServer } from './helpers.jsx'

describe('getSafeRedirect', () => {
  it.each([
    'https://evil.com', '//evil.com', 'javascript:alert(1)', '/\\evil.com', '/\t/evil.com',
    '/x/..//evil.com', 'evil.com', '', null, undefined,
  ])('rejects %j', (target) => {
    expect(getSafeRedirect(target)).toBe('/')
  })

  it('keeps a path inside the app', () => {
    expect(getSafeRedirect('/proposals/7?tab=results#top')).toBe('/proposals/7?tab=results#top')
  })
})

describe('error messages', () => {
  it.each([
    [500, 1, 'השירות אינו זמין כרגע, נא לנסות שוב בעוד רגע.'],
    [200, 2, 'השירות אינו זמין כרגע, נא לנסות שוב בעוד רגע.'],
    [400, 3, 'אחד הנתונים שהוזנו אינו תקין — נא לבדוק את השדות.'],
    [409, 4, 'כתובת האימייל כבר רשומה במערכת.'],
    [401, 5, 'אימייל או סיסמה שגויים.'],
    [403, 6, 'אימות האבטחה (reCAPTCHA) נכשל, נא לנסות שוב.'],
    [429, 7, 'בוצעו יותר מדי ניסיונות כושלים — נא להמתין דקה ולנסות שוב.'],
    [401, 8, 'פג תוקף החיבור — נא להתחבר מחדש.'],
    [404, 9, 'המשאב המבוקש לא נמצא.'],
    [500, 10, 'שגיאת שרת בלתי צפויה, נא לנסות שוב.'],
  ])('HTTP %i with code %i', async (status, code, message) => {
    mockServer({ '/auth/me': () => fail(status, code) })
    await expect(authApi.me()).rejects.toMatchObject({ code, message })
  })

  it('handles a response that is not JSON', async () => {
    mockServer({ '/auth/me': () => new Response('Invalid CORS request', { status: 403 }) })
    await expect(authApi.me()).rejects.toMatchObject({ code: 10 })
  })
})

describe('reCAPTCHA', () => {
  // A new module per test, because the script is loaded only once per page.
  let recaptcha
  const findScripts = () => document.querySelectorAll('script[src*="recaptcha/api.js"]')

  beforeEach(async () => {
    vi.resetModules()
    recaptcha = await import('../utils/recaptcha.js')
  })
  afterEach(() => findScripts().forEach((script) => script.remove()))

  it("returns '' and adds no script without a site key", async () => {
    expect(await recaptcha.getCaptchaToken('login')).toBe('')
    expect(findScripts()).toHaveLength(0)
  })

  it('loads the script once and gets a new token for each action', async () => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'test-key')
    const execute = vi.fn((key, { action }) => googlePromise(Promise.resolve(`token-${action}`)))
    vi.stubGlobal('grecaptcha', { ready: (callback) => callback(), execute })

    const first = recaptcha.getCaptchaToken('login')
    const second = recaptcha.getCaptchaToken('register')
    expect(findScripts()).toHaveLength(1)
    expect(findScripts()[0].src).toBe('https://www.google.com/recaptcha/api.js?render=test-key')
    findScripts()[0].onload()

    expect(await first).toBe('token-login')
    expect(await second).toBe('token-register')
    expect(execute).toHaveBeenCalledWith('test-key', { action: 'login' })
    expect(execute).toHaveBeenCalledWith('test-key', { action: 'register' })
  })

  it('reports code 6 when the script is blocked, and can retry', async () => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'test-key')
    const attempt = recaptcha.getCaptchaToken('login')
    findScripts()[0].onerror()
    await expect(attempt).rejects.toMatchObject({ code: 6 })
    expect(findScripts()).toHaveLength(0)

    recaptcha.getCaptchaToken('login').catch(() => {})
    expect(findScripts()).toHaveLength(1)
    findScripts()[0].onerror()
  })
})
