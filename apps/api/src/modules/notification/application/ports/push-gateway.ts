import type { PushAddress } from './alert-devices.js'

/** What the device gets. No medicine, and nothing about a patient (INV-20). */
export interface TestMessage {
  readonly kind: 'test'
  readonly token: string
}

/** The push services of the browsers. Never inside a transaction: they can be slow. */
export abstract class PushGateway {
  /** What a browser needs to subscribe to us. Null if this server sends no alerts. */
  abstract readonly serverKey: string | null
  abstract knows(endpoint: string): boolean
  /**
   * `gone`: this browser takes no alerts any more. Everything else that goes wrong is a
   * `PushFailure`, and can be tried again.
   */
  abstract send(to: PushAddress, message: TestMessage, seconds: number): Promise<'taken' | 'gone'>
}
