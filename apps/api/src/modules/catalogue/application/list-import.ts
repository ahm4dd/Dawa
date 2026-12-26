import { Injectable } from '@nestjs/common'

import { Transactions } from '@/shared-kernel/transactions.js'

import { OfficialList } from './official-list.js'

import type { OnApplicationBootstrap } from '@nestjs/common'

/** All or nothing: with a wrong line the server does not start with half a list (FR-CAT-004). */
@Injectable()
export class ListImport implements OnApplicationBootstrap {
  constructor(
    private readonly list: OfficialList,
    private readonly transactions: Transactions,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.transactions.run(async () => this.list.import())
  }
}
