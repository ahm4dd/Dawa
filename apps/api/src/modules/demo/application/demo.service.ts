import { Injectable } from '@nestjs/common'

import { LiveService } from '@/app/live/live.service.js'
import { DemoData } from '@/modules/demo/application/demo-data.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { OnApplicationBootstrap } from '@nestjs/common'

@Injectable()
export class DemoService implements OnApplicationBootstrap {
  constructor(
    private readonly data: DemoData,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.transactions.run(async () => this.data.addSamples())
  }

  async reset(): Promise<void> {
    await this.transactions.run(async () => {
      await this.data.deleteActivity()
      await this.live.publishToEveryone('reset')
    })
  }
}
