import { Injectable } from '@nestjs/common'

import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { assertInIraq } from '@/modules/pharmacy/domain/policies/papers.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { NewPharmacy } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'

/**
 * What a registration does, on a page or with a command (FR-PHA-001). The pharmacy waits for a
 * second administrator (FR-ADM-003). Only inside a transaction.
 */
@Injectable()
export class RegistrationStep {
  constructor(
    private readonly pharmacies: PharmacyRepository,
    private readonly reader: PharmacyReader,
  ) {}

  async take(pharmacy: NewPharmacy, decidedBy: string): Promise<{ id: string; number: number }> {
    if ((await this.reader.daysUntil(pharmacy.licence.expiresOn)) < 0) {
      throw new DomainError('wrong-state', 'This licence has already ended')
    }
    assertInIraq(pharmacy.papers)
    return this.pharmacies.register(pharmacy, decidedBy)
  }
}
