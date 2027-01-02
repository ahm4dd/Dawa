import { Injectable } from '@nestjs/common'

import { DemoChoice } from '@/modules/demo/application/ports/demo-choice.js'
import { DemoData } from '@/modules/demo/application/ports/demo-data.js'
import { WrongCodes } from '@/modules/reservation/index.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { NamedPharmacy } from '@/modules/pharmacy/index.js'
import type { OnApplicationBootstrap } from '@nestjs/common'

@Injectable()
export class DemoService implements OnApplicationBootstrap {
  constructor(
    private readonly data: DemoData,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
    private readonly choice: DemoChoice,
    private readonly acting: ActingAs,
    private readonly wrongCodes: WrongCodes,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.acting.asSystem(async () =>
      this.transactions.run(async () => {
        await this.data.addSamples()
        // The database refuses this if it has real accounts, and the server then does not start.
        if (this.choice.withPeople) await this.data.addPeople()
      }),
    )
  }

  async pharmacies(): Promise<NamedPharmacy[]> {
    return this.data.listPharmacies()
  }

  async reset(): Promise<void> {
    await this.transactions.run(async () => {
      await this.data.deleteActivity()
      await this.live.publishToEveryone('reset')
    })
    this.wrongCodes.clear()
  }
}
