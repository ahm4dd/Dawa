import { Injectable } from '@nestjs/common'

import { ListChoice } from '@/modules/catalogue/application/ports/list-choice.js'
import { OfficialList } from '@/modules/catalogue/application/ports/official-list.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { OnApplicationBootstrap } from '@nestjs/common'

/** All or nothing: with a wrong line the server does not start with half a list (FR-CAT-004). */
@Injectable()
export class ListImport implements OnApplicationBootstrap {
  constructor(
    private readonly list: OfficialList,
    private readonly transactions: Transactions,
    private readonly choice: ListChoice,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.transactions.run(async () => this.list.import(this.choice.withUncheckedNames))
  }
}
