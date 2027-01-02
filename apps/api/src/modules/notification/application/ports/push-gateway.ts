import type { PushAddress } from './alert-devices.js'

/** What an alert says. No medicine, and nothing about a patient (INV-20). */
export type AlertContent =
  | { readonly kind: 'test' }
  /** With the number of the pharmacy, because a person can work at two. */
  | { readonly kind: 'request' | 'reservation' | 'recall' | 'check'; readonly pharmacy: number }

/** What the device gets. */
export type PushMessage = AlertContent & { readonly token: string }

/** The push services of the browsers. Never inside a transaction: they can be slow. */
export abstract class PushGateway {
  /** What a browser needs to subscribe to us. Null if this server sends no alerts. */
  abstract readonly serverKey: string | null
  abstract knows(endpoint: string): boolean
  /**
   * `gone`: this browser takes no alerts any more. Everything else that goes wrong is a
   * `PushFailure`, and can be tried again.
   */
  abstract send(to: PushAddress, message: PushMessage, seconds: number): Promise<'taken' | 'gone'>
}
