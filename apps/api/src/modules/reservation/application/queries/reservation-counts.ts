import { Injectable } from '@nestjs/common'

import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { ReservationNumbersReader } from '@/modules/reservation/application/ports/reservation-numbers-reader.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { ReservationPeriods } from '@/modules/reservation/application/ports/reservation-numbers-reader.js'

/** What became of the reservations at a pharmacy (FR-PHA-040). Never for patients or other pharmacies. */
@Injectable()
export class ReservationCounts {
  constructor(
    private readonly reader: ReservationNumbersReader,
    private readonly directory: PharmacyDirectory,
  ) {}

  async of(pharmacyId: string): Promise<ReservationPeriods> {
    // An administrator can ask for any. Zeros would look like a pharmacy that gets nothing.
    const cards = await this.directory.cards([pharmacyId])
    if (!cards.has(pharmacyId)) throw new DomainError('not-found', 'No such pharmacy')
    return this.reader.of(pharmacyId)
  }
}
