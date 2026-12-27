import { Injectable } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { OfficialList } from './ports/official-list.js'

import type { OnApplicationBootstrap } from '@nestjs/common'

/** All or nothing: with a wrong line the server does not start with half a list (FR-CAT-004). */
@Injectable()
export class ListImport implements OnApplicationBootstrap {
  constructor(
    private readonly list: OfficialList,
    private readonly transactions: Transactions,
    private readonly settings: Settings,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.transactions.run(async () =>
      // Unchecked names only where the pharmacies are invented too.
      this.list.import(this.settings.samplePharmacies),
    )
  }
}
