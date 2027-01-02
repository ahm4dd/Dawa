import { Injectable } from '@nestjs/common'

import { PeopleService } from '@/modules/identity/index.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { assertInIraq } from '@/modules/pharmacy/domain/policies/papers.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { asOperator } from '@/shared-kernel/as-operator.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { RegisteredPharmacy } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import type { NewPharmacy } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'

/** An administrator writes down a pharmacy from its papers. It waits for a second one (FR-PHA-001). */
@Injectable()
export class RegisterPharmacyHandler {
  constructor(
    private readonly pharmacies: PharmacyRepository,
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
      if ((await this.reader.daysUntil(pharmacy.licence.expiresOn)) < 0) {
        throw new DomainError('wrong-state', 'This licence has already ended')
      }
      assertInIraq(pharmacy.papers)
      const number = await this.pharmacies.register(pharmacy, decidedBy)
      const registered = await this.reader.find(number)
      if (!registered) throw new Error('The pharmacy was not stored')
      return registered
    })
  }
}
