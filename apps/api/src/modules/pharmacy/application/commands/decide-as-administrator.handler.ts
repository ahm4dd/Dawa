import { Injectable } from '@nestjs/common'

import { DecisionStep } from '@/modules/pharmacy/application/commands/decision-step.js'
import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { versionOf } from '@/modules/pharmacy/domain/policies/licence.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { AskedDecision } from '@/modules/pharmacy/application/commands/decision-step.js'

/** Who may take part, decided on a page by whoever is signed in there (FR-ADM-002 to 004). */
@Injectable()
export class DecideAsAdministratorHandler {
  constructor(
    private readonly pharmacies: PharmacyRepository,
    private readonly step: DecisionStep,
    private readonly transactions: Transactions,
  ) {}

  /** `seen` is the version that stood on the page (`versionOf`). */
  async execute(
    accountId: string,
    pharmacyId: string,
    asked: AskedDecision,
    seen: string,
  ): Promise<void> {
    await this.transactions.run(async () => {
      const pharmacy = await this.pharmacies.loadById(pharmacyId)
      if (!pharmacy) throw new DomainError('not-found', 'No such pharmacy')
      const { standing, licence, papers } = pharmacy
      if (versionOf({ ...standing, licence, papers }) !== seen) {
        throw new DomainError('wrong-state', 'Somebody else has changed it since it was read')
      }
      await this.step.take(pharmacy, asked, accountId)
    })
  }
}
