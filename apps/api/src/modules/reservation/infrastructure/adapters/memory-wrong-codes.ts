import { Injectable } from '@nestjs/common'

import { WrongCodes } from '@/modules/reservation/application/ports/wrong-codes.js'

import type { Attempt } from '@/modules/reservation/application/ports/wrong-codes.js'

/**
 * In memory, like the other limits for now: a restart forgets them, and two servers would count
 * each for itself (SAD §13).
 */
@Injectable()
export class MemoryWrongCodes extends WrongCodes {
  /** The oldest first. */
  readonly #attempts = new Map<string, readonly Date[]>()

  take({ accountId, at, since, most }: Attempt): { readonly oldest: Date } | undefined {
    this.#forgetBefore(since)
    const before = this.#attempts.get(accountId) ?? []
    // The limit may have become lower meanwhile, so it is not always the first one.
    const oldest = before.at(-most)
    if (oldest) return { oldest }
    this.#attempts.set(accountId, [...before, at])
    return undefined
  }

  giveBack({ accountId, at }: Attempt): void {
    const before = this.#attempts.get(accountId) ?? []
    const place = before.indexOf(at)
    if (place !== -1) this.#keep(accountId, before.toSpliced(place, 1))
  }

  clear(): void {
    this.#attempts.clear()
  }

  #forgetBefore(since: Date): void {
    for (const [accountId, all] of this.#attempts) {
      this.#keep(
        accountId,
        all.filter((at) => at > since),
      )
    }
  }

  #keep(accountId: string, attempts: readonly Date[]): void {
    if (attempts.length > 0) this.#attempts.set(accountId, attempts)
    else this.#attempts.delete(accountId)
  }
}
