/** Stands in for the browser's EventSource, which jsdom does not have. Tests send the events by hand. */
export class FakeEventSource {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSED = 2
  /** Every connection of the current test, in order. */
  static all = []

  constructor(url, options) {
    this.url = url
    this.options = options
    this.readyState = FakeEventSource.CONNECTING
    this.listeners = {}
    FakeEventSource.all.push(this)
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

  send(result) {
    this.listeners.tally({ data: JSON.stringify(result) })
  }

  /** `isFinal` is an error answer: the browser does not try again. Otherwise it reconnects by itself. */
  fail({ isFinal = false } = {}) {
    this.readyState = isFinal ? FakeEventSource.CLOSED : FakeEventSource.CONNECTING
    this.onerror?.()
  }
}
