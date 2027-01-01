import { waitFor } from '@testing-library/react'
import { expect } from 'vitest'

/** Stands in for the browser's EventSource, which jsdom does not have. Tests send the events by hand. */
export class FakeEventSource {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSED = 2
  /** Every connection of the current test, in order. */
  static all = []
  /** A fake server that answers by itself sets this. */
  static onCreate = null

  constructor(url, options) {
    this.url = url
    this.options = options
    this.readyState = FakeEventSource.CONNECTING
    this.listeners = {}
    FakeEventSource.all.push(this)
    FakeEventSource.onCreate?.(this)
  }

  /** The newest connection, once there is one: the page opens it a moment after it shows its content. */
  static async opened() {
    await waitFor(() => expect(FakeEventSource.last).toBeDefined())
    return FakeEventSource.last
  }

  static get last() {
    return FakeEventSource.all.at(-1)
  }

  /** Connections that are not closed. */
  static get active() {
    return FakeEventSource.all.filter(({ readyState }) => readyState !== FakeEventSource.CLOSED)
  }

  addEventListener(name, listener) {
    this.listeners[name] = listener
  }

  close() {
    this.readyState = FakeEventSource.CLOSED
  }

  connect() {
    this.readyState = FakeEventSource.OPEN
    this.onopen?.()
  }

  /** Every connection of the app listens to one kind of event. */
  send(data) {
    for (const listener of Object.values(this.listeners)) listener({ data: JSON.stringify(data) })
  }

  /** `isFinal` is an error answer: the browser does not try again. Otherwise it reconnects by itself. */
  fail({ isFinal = false } = {}) {
    this.readyState = isFinal ? FakeEventSource.CLOSED : FakeEventSource.CONNECTING
    this.onerror?.()
  }
}
