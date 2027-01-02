import { Injectable } from '@nestjs/common'

import { OpenReservations } from '@/modules/pharmacy/application/ports/open-reservations.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { assertMayComeBack } from '@/modules/pharmacy/domain/policies/licence.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { PublicDetails } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'

/**
 * Its trade names, its address and its phone number, by its owner (FR-PHA-018). Nobody checks them
 * again: its legal name and its place, which were checked, stay as they are (INV-18).
 */
@Injectable()
export class ChangeDetailsHandler {
  constructor(
    private readonly pharmacies: PharmacyRepository,
    private readonly reader: PharmacyReader,
    private readonly reservations: OpenReservations,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  /** A patient who is on the way reads the new address at once. */
  async execute(pharmacyId: string, details: PublicDetails): Promise<void> {
    await this.transactions.run(async () => {
      const found = await this.reader.findOwn(pharmacyId)
      if (!found) throw new DomainError('not-found', 'No such pharmacy')
      assertMayComeBack(found.standing)
      if (!(await this.pharmacies.changeDetails(pharmacyId, details))) return
      await this.reservations.tellPatients(pharmacyId)
      await this.live.publish([`pharmacy:${pharmacyId}`])
    })
  }
}
