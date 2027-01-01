import { Injectable } from '@nestjs/common'

import { BlockedNameRepository } from '@/modules/catalogue/application/ports/blocked-name.repository.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

/** Takes back the block of an administrator. Names of the national list stay blocked. */
@Injectable()
export class AllowNameHandler {
  constructor(
    private readonly names: BlockedNameRepository,
    private readonly transactions: Transactions,
    private readonly time: Time,
  ) {}

  async execute(administratorId: string, key: string): Promise<void> {
    await this.transactions.run(async () => {
      const at = await this.time.now()
      if (await this.names.allow({ key, by: administratorId, at })) return
      throw new DomainError('wrong-state', 'No administrator blocks this name any more')
    })
  }
}
