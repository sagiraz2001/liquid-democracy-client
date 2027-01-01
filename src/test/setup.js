import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { MotionGlobalConfig } from 'framer-motion'
import { toast } from 'sonner'
import { afterEach, beforeEach, vi } from 'vitest'
import { FakeEventSource } from './fakeEventSource.js'

MotionGlobalConfig.skipAnimations = true
configure({ asyncUtilTimeout: 5000 }) // The default of 1 second is too short on a busy computer.

// Browser features that Radix and Sonner use and jsdom does not have.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.matchMedia = (query) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
})
Element.prototype.scrollIntoView = () => {}
window.scrollTo = () => {}
window.history.scrollRestoration = 'auto' // The default of real browsers.
Element.prototype.hasPointerCapture = () => false
Element.prototype.setPointerCapture = () => {}
Element.prototype.releasePointerCapture = () => {}

beforeEach(() => {
  // Vitest also reads .env.local, so tests must not depend on a developer's real key.
  vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', '')
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080')
  FakeEventSource.all = []
  FakeEventSource.onCreate = null
  vi.stubGlobal('EventSource', FakeEventSource)
})

afterEach(() => {
  toast.dismiss() // Sonner keeps toasts in module state, so they would leak into the next test.
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})
