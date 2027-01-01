// The motion cases of the Stage 3 plan (VFE-16 and VFE-26). Here the animations really run,
// unlike in the other files, where setup.js skips them.
import { readFileSync, readdirSync } from 'node:fs'
import { act, render, screen, waitFor } from '@testing-library/react'
import { MotionConfig, MotionGlobalConfig } from 'framer-motion'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import AnimatedNumber from '../../components/ui/AnimatedNumber.jsx'
import ResultsDonutChart from '../../components/voting/ResultsDonutChart.jsx'
import { EASE_FLUID, EASE_MICRO, TRANSITIONS, getStaggerDelay } from '../../motion/tokens.js'
import { getResults } from '../../utils/results.js'
import { FakeEventSource } from '../fakeEventSource.js'
import { USER, makeProposal, makeTally, mockServer, ok, renderApp } from '../helpers.jsx'

const wait = (ms) => act(() => new Promise((resolve) => { setTimeout(resolve, ms) }))
const results = (votes) => getResults(makeTally(votes))
const Chart = ({ votes }) => <ResultsDonutChart results={results(votes)} highlighted={null} getHighlightProps={() => ({})} />
const arc = () => parseFloat(document.querySelector('[data-slice="FOR"]').style.strokeDasharray)

let consoleError
let consoleWarn
beforeAll(() => { MotionGlobalConfig.skipAnimations = false })
afterAll(() => { MotionGlobalConfig.skipAnimations = true })
beforeEach(() => {
  consoleError = vi.spyOn(console, 'error')
  consoleWarn = vi.spyOn(console, 'warn')
})
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled()
  expect(consoleWarn).not.toHaveBeenCalled()
  vi.restoreAllMocks()
})

describe('VFE-16 motion', () => {
  it('uses the agreed durations and curves, with nothing that bounces', () => {
    expect(EASE_FLUID).toEqual([0.22, 1, 0.36, 1])
    expect(EASE_MICRO).toEqual([0.4, 0, 0.2, 1])
    const inRange = (names, min, max) => names.forEach((name) => {
      expect(TRANSITIONS[name].duration, name).toBeGreaterThanOrEqual(min)
      expect(TRANSITIONS[name].duration, name).toBeLessThanOrEqual(max)
    })
    inRange(['press', 'select'], 0.15, 0.18)
    inRange(['popover', 'panel'], 0.16, 0.22)
    inRange(['page', 'status'], 0.22, 0.26)
    inRange(['morph', 'draw'], 0.45, 0.55)
    inRange(['number'], 0.32, 0.38)
    for (const transition of Object.values(TRANSITIONS)) expect(transition.type).toBeUndefined()
    expect([0, 1, 2, 4, 5, 50].map(getStaggerDelay)).toEqual([0, 0.035, 0.07, 0.14, 0.16, 0.16])
    const sources = readdirSync('src', { recursive: true }).filter((file) => /\.jsx?$/.test(file) && !file.includes('.test.'))
    for (const file of sources) expect(readFileSync(`src/${file}`, 'utf8'), file).not.toMatch(/type: 'spring'|bounce:/)
  })

  it('counts through whole numbers, and keeps equal digit widths', async () => {
    const { container, rerender } = render(<AnimatedNumber value={0} />)
    expect(container.firstChild).toHaveClass('tabular-nums')
    rerender(<AnimatedNumber value={1000} />)
    const seen = new Set()
    for (let i = 0; i < 12; i++) {
      seen.add(container.textContent)
      await wait(20)
    }
    await waitFor(() => expect(container).toHaveTextContent(/^1000$/))
    const between = [...seen].map(Number).filter((value) => value > 0 && value < 1000)
    expect(between.length).toBeGreaterThan(1)
    expect(between.every(Number.isInteger)).toBe(true)
  })

  it('E2E-LD-12 never keeps a number that was replaced before it was drawn, also with reduced motion', async () => {
    for (const skipAnimations of [true, false]) {
      MotionGlobalConfig.skipAnimations = skipAnimations
      const { container, rerender, unmount } = render(<AnimatedNumber value={0} />)
      rerender(<AnimatedNumber value={2} />) // Two live events within one frame: there and back.
      rerender(<AnimatedNumber value={0} />)
      await wait(500)
      expect(container).toHaveTextContent(/^0$/)
      unmount()
    }
  })

  it('moves a slice from its old length to the new one, never through zero', async () => {
    const { rerender } = render(<Chart votes={{ votesFor: 5 }} />)
    await waitFor(() => expect(arc()).toBeCloseTo(124.2, 0))
    rerender(<Chart votes={{ votesFor: 15 }} />)
    const seen = []
    for (let i = 0; i < 15; i++) {
      seen.push(arc())
      await wait(20)
    }
    await waitFor(() => expect(arc()).toBeCloseTo(372.5, 0))
    expect(Math.min(...seen)).toBeGreaterThan(123)
    expect(seen.some((length) => length > 130 && length < 370)).toBe(true)
    expect([...seen].sort((a, b) => a - b)).toEqual(seen)
  })

  it('jumps straight to the result when animations are turned off', async () => {
    const Reduced = ({ votes }) => (
      <MotionConfig reducedMotion="user" skipAnimations><Chart votes={votes} /></MotionConfig>
    )
    const { rerender } = render(<Reduced votes={{ votesFor: 5 }} />)
    await wait(50)
    expect(arc()).toBeCloseTo(124.2, 0)
    rerender(<Reduced votes={{ votesFor: 15 }} />)
    await wait(50)
    expect(arc()).toBeCloseTo(372.5, 0)
    expect(screen.getByText('15')).toBeInTheDocument()
  })

  it('turns the animations off for a reader who asked for less motion', () => {
    expect(readFileSync('src/App.jsx', 'utf8')).toMatch(/useReducedMotion\(\)[\s\S]*skipAnimations=\{prefersReducedMotion/)
    const css = readFileSync('src/style.css', 'utf8')
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.skeleton::after \{\s*display: none/)
    const badge = readFileSync('src/components/ui/LiveBadge.jsx', 'utf8')
    expect(badge).toContain('animate-live rounded-full bg-emerald motion-reduce:animate-none')
  })

  it('shows a skeleton with the parts of the page, then the page', async () => {
    let answer
    const reply = new Promise((resolve) => { answer = resolve })
    mockServer({ '/auth/me': () => ok({ user: USER }), '/proposals/7': () => reply })
    renderApp('/proposals/7')
    await screen.findByText('טוענים את ההצעה…')
    expect(document.querySelectorAll('.skeleton-ring')).toHaveLength(1)
    expect(document.querySelectorAll('main section')).toHaveLength(4)
    await act(async () => answer(ok({ proposal: makeProposal({ id: 7 }), serverTime: new Date().toISOString() })))
    expect(await screen.findByText('הקול שלי')).toBeInTheDocument()
    expect(document.querySelector('.skeleton')).toBeNull()
    expect(document.querySelectorAll('main section')).toHaveLength(4)
  })
})

describe('VFE-26 leaving in the middle of an animation', () => {
  it('stops the numbers and the chart', async () => {
    const { rerender, unmount } = render(<Chart votes={{ votesFor: 1 }} />)
    await wait(30)
    rerender(<Chart votes={{ votesFor: 18 }} />)
    await wait(60)
    unmount()
    await wait(100)
    const frames = vi.spyOn(globalThis, 'requestAnimationFrame')
    await wait(600)
    expect(frames).not.toHaveBeenCalled()
  })

  it('stops the live connection of the page', async () => {
    const proposal = makeProposal({ id: 7 })
    mockServer({ '/auth/me': () => ok({ user: USER }), '/proposals/7': () => ok({ proposal, serverTime: new Date().toISOString() }) })
    const { unmount } = renderApp('/proposals/7')
    await screen.findByText('הקול שלי')
    await waitFor(() => expect(FakeEventSource.all).toHaveLength(1))
    act(() => {
      FakeEventSource.last.connect()
      FakeEventSource.last.send({ proposalId: 7, status: 'OPEN', tally: makeTally({ votesFor: 9 }), serverTime: new Date().toISOString() })
    })
    await wait(40)
    unmount()
    expect(FakeEventSource.active).toHaveLength(0)
    await wait(600)
  })
})
