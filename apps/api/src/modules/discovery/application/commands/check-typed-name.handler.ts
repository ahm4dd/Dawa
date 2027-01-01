import { Injectable } from '@nestjs/common'

import { TypedNameReview } from '@/modules/discovery/application/ports/typed-name-review.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { SeenTypedName } from '@/modules/discovery/application/ports/typed-name-review.js'

/** An administrator has looked at a typed name, and nothing is to do (FR-CAT-021). */
@Injectable()
export class CheckTypedNameHandler {
  constructor(
    private readonly names: TypedNameReview,
    private readonly transactions: Transactions,
    private readonly time: Time,
  ) {}

  async execute(administratorId: string, seen: SeenTypedName): Promise<void> {
    await this.transactions.run(async () => {
      if (await this.names.markChecked(seen, administratorId, await this.time.now())) return
      throw new DomainError(
        'wrong-state',
        'This typed name does not wait any more, or was reported since',
      )
    })
  }
}
