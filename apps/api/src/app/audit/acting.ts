import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'

import { Injectable } from '@nestjs/common'

import type { ActingAs } from '@/shared-kernel/acting-as.js'
import type { AccountKind, Actor } from '@/shared-kernel/actor.js'

/** Who changes something, and on which way (FR-AUD-002). */
export interface Acting {
  /** `operator` is somebody who runs a command on the server, `unknown` is not signed in. */
  readonly type: AccountKind | 'operator' | 'system' | 'unknown'
  readonly accountId: string | null
  /** The pharmacy that the person acts for. */
  readonly pharmacyId: string | null
  readonly channel: 'web' | 'command' | 'system'
  /** The same for everything that one request does. */
  readonly correlationId: string
}

/** What a route of the web API knows. The guards fill in `user` before the route runs. */
interface WebRequest {
  readonly params: unknown
  readonly user?: Actor | null
}

/**
 * Remembers who acts, until the database asks at the start of a transaction. Outside of all of
 * these nobody acts, and the database then refuses every change that needs an audit record.
 */
@Injectable()
export class ActingContext implements ActingAs {
  readonly #now = new AsyncLocalStorage<() => Acting>()

  current(): Acting | undefined {
    return this.#now.getStore()?.()
  }

  /** Asks the request again each time, because the person becomes known only on the way. */
  forRequest<T>(request: WebRequest, work: () => T): T {
    const correlationId = randomUUID()
    return this.#now.run(() => ({ ...personOf(request), channel: 'web', correlationId }), work)
  }

  async asSystem<T>(work: () => Promise<T>): Promise<T> {
    return this.#nobody('system', 'system', work)
  }

  async asOperator<T>(work: () => Promise<T>): Promise<T> {
    return this.#nobody('operator', 'command', work)
  }

  async #nobody<T>(
    type: 'system' | 'operator',
    channel: 'system' | 'command',
    work: () => Promise<T>,
  ): Promise<T> {
    const acting = { type, accountId: null, pharmacyId: null, channel, correlationId: randomUUID() }
    return this.#now.run(() => acting, work)
  }
}

function personOf({ user, params }: WebRequest): Omit<Acting, 'channel' | 'correlationId'> {
  if (!user) return { type: 'unknown', accountId: null, pharmacyId: null }
  const { pharmacyId: asked } = params as { pharmacyId?: string }
  // An administrator changes things at a pharmacy, but does not act for it.
  const own = user.memberships.find(({ pharmacyId }) => pharmacyId === asked)
  return { type: user.kind, accountId: user.accountId, pharmacyId: own?.pharmacyId ?? null }
}
