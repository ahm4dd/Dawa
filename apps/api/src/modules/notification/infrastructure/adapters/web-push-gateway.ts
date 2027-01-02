import { createHmac } from 'node:crypto'

import { generateRequestDetails } from 'web-push'

import { PushFailure } from '@/modules/notification/application/ports/push-failure.js'
import { isPushService } from '@/modules/notification/domain/policies/push-services.js'

import type { PushKeys } from './push-keys.js'
import type { PushAddress } from '@/modules/notification/application/ports/alert-devices.js'
import type {
  PushGateway,
  PushMessage,
} from '@/modules/notification/application/ports/push-gateway.js'

/** Shorter than the longest job. */
const LONGEST_MS = 10_000
/** The service does not know the browser any more: alerts were switched off there. */
const GONE = new Set([404, 410])

export interface PushOptions {
  /** Undefined: this server sends no alerts. */
  readonly keys: PushKeys | undefined
  /** Whom a push service can ask about us. Never an address of a person. */
  readonly contact: string
  readonly testService: string | undefined
}

/** Web Push (ADR-0020). The services get only encrypted text. */
export class WebPushGateway implements PushGateway {
  readonly #options: PushOptions

  constructor(options: PushOptions) {
    this.#options = options
  }

  get serverKey(): string | null {
    return this.#options.keys?.publicKey ?? null
  }

  knows(endpoint: string): boolean {
    return isPushService(endpoint, this.#options.testService)
  }

  async send(
    { endpoint, p256dh, auth }: PushAddress,
    message: PushMessage,
    seconds: number,
  ): Promise<'taken' | 'gone'> {
    const { keys, contact } = this.#options
    if (!keys) throw new PushFailure('no keys')
    // Once more, because the list can have changed since the browser was added (T-26).
    if (!this.knows(endpoint)) throw new PushFailure('unknown service')
    const { headers, body, method } = generateRequestDetails(
      { endpoint, keys: { p256dh, auth } },
      JSON.stringify(message),
      {
        vapidDetails: { subject: contact, ...keys },
        TTL: seconds,
        urgency: 'high',
        topic: topicOf(auth, message),
      },
    )
    const status = await fetch(endpoint, {
      method,
      headers: Object.entries(headers)
        // `fetch` counts by itself.
        .filter(([name]) => name !== 'Content-Length')
        .map(([name, value]): [string, string] => [name, String(value)]),
      body: new Uint8Array(body),
      // A service never sends us anywhere else, so this would be a trick.
      redirect: 'error',
      signal: AbortSignal.timeout(LONGEST_MS),
    }).then(async (response) => {
      // Nobody reads it, and it can hold the address of the browser.
      await response.body?.cancel()
      return response.status
    }, reasonOf)
    if (typeof status === 'string') throw new PushFailure(status)
    if (GONE.has(status)) return 'gone'
    if (status < 200 || status > 299) throw new PushFailure(String(status))
    return 'taken'
  }
}

/**
 * While a phone is off, a newer alert takes the place of a waiting one with the same topic (RFC 8030).
 * The service can read a topic, and there are few kinds and pharmacies to try. So the key is the secret
 * of this browser, which the service does not know. Otherwise it could see who works together.
 */
const topicOf = (auth: string, message: PushMessage): string => {
  const pharmacy = message.kind === 'test' ? '' : message.pharmacy
  const text = [message.kind, pharmacy].join(' ')
  return createHmac('sha256', auth).update(text).digest('base64url').slice(0, 32)
}

/** The message of such an error can repeat the address, so only its kind goes on. */
const reasonOf = (error: unknown): string =>
  error instanceof Error && error.name === 'TimeoutError' ? 'too slow' : 'not reached'
