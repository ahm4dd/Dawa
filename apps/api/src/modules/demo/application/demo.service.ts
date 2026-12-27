import { Injectable } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { Settings } from '@/app/config/settings.js'
import { LiveService } from '@/app/live/live.service.js'
import { DemoData } from '@/modules/demo/application/ports/demo-data.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { OnApplicationBootstrap } from '@nestjs/common'

@Injectable()
export class DemoService implements OnApplicationBootstrap {
  constructor(
    private readonly data: DemoData,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
    private readonly settings: Settings,
    private readonly context: ActingContext,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.context.asSystem(async () =>
      this.transactions.run(async () => {
        await this.data.addSamples()
        // The database refuses this if it has real accounts, and the server then does not start.
        if (this.settings.demo) await this.data.addPeople()
      }),
    )
  }

  async pharmacies(): Promise<{ id: string; number: number }[]> {
    return this.data.listPharmacies()
  }

  async reset(): Promise<void> {
    await this.transactions.run(async () => {
      await this.data.deleteActivity()
      await this.live.publishToEveryone('reset')
    })
  }
}
