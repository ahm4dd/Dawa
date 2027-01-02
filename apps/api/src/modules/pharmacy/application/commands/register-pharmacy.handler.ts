import { Injectable } from '@nestjs/common'

import { PeopleService } from '@/modules/identity/index.js'
import { RegistrationStep } from '@/modules/pharmacy/application/commands/registration-step.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { asOperator } from '@/shared-kernel/as-operator.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { RegisteredPharmacy } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import type { NewPharmacy } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'

/**
 * The same registration with `pnpm pharmacy` on the server, for when nobody can sign in. The audit
 * record says `operator`. On a page it is `RegisterAsAdministratorHandler`.
 */
@Injectable()
export class RegisterPharmacyHandler {
  constructor(
    private readonly step: RegistrationStep,
    private readonly reader: PharmacyReader,
    private readonly people: PeopleService,
    private readonly transactions: Transactions,
    private readonly acting: ActingAs,
  ) {}

  /** With `store: false` everything is tried in the database and then undone. */
  async execute(
    administrator: string,
    pharmacy: NewPharmacy,
    { store }: { store: boolean },
  ): Promise<RegisteredPharmacy> {
    return asOperator(this.acting, this.transactions, store, async () => {
      const decidedBy = await this.people.findAdministrator(administrator)
      const { number } = await this.step.take(pharmacy, decidedBy)
      const registered = await this.reader.find(number)
      if (!registered) throw new Error('The pharmacy was not stored')
      return registered
    })
  }
}
