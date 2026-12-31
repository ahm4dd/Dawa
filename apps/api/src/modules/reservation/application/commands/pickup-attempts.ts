import { Injectable, Logger } from '@nestjs/common'

import { WrongCodes } from '@/modules/reservation/application/ports/wrong-codes.js'
import { codeUnknown } from '@/modules/reservation/domain/aggregates/reservation.js'
import { readPickupCode } from '@/modules/reservation/domain/value-objects/pickup-code.js'
import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Time } from '@/shared-kernel/time.js'

import type { Member } from '@/shared-kernel/actor.js'

const WINDOW_MINUTES = 15

const isWrongCode = (error: unknown): boolean =>
  error instanceof DomainError && error.code === 'code-unknown'

/**
 * Everything that takes a pickup code goes through here, so that nobody can try codes until one
 * fits (FR-RES-021). After too many wrong ones, the right one has to wait too.
 */
@Injectable()
export class PickupAttempts {
  readonly #logger = new Logger(PickupAttempts.name)

  constructor(
    private readonly wrongCodes: WrongCodes,
    private readonly parameters: Parameters,
    private readonly time: Time,
  ) {}

  async check<T>(
    { accountId }: Member,
    typed: string,
    work: (code: string) => Promise<T>,
  ): Promise<T> {
    const code = readPickupCode(typed)
    // This can never be a code, so it was no attempt, and there is nothing to look for.
    if (!code) throw codeUnknown()
    const { wrongCodes: most } = await this.parameters.current()
    const at = await this.time.now()
    const attempt = { accountId, at, since: minutesAfter(at, -WINDOW_MINUTES), most }
    const tooMany = this.wrongCodes.take(attempt)
    if (tooMany) {
      this.#logger.warn('Too many wrong pickup codes')
      throw new DomainError('too-many-tries', 'Too many wrong pickup codes', {
        until: minutesAfter(tooMany.oldest, WINDOW_MINUTES),
      })
    }
    try {
      const done = await work(code)
      this.wrongCodes.giveBack(attempt)
      return done
    } catch (error) {
      if (!isWrongCode(error)) this.wrongCodes.giveBack(attempt)
      throw error
    }
  }
}
