import { Injectable } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'
import { AccountRepository } from '@/modules/identity/application/ports/account.repository.js'

import type { OnApplicationBootstrap } from '@nestjs/common'

/** Real people never join a database in which anyone could be anyone. */
@Injectable()
export class NoDemoAccounts implements OnApplicationBootstrap {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly settings: Settings,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!this.settings.demo && (await this.accounts.hasDemoAccounts())) {
      throw new Error('This is the database of the demo. Real accounts need an empty one.')
    }
  }
}
