import { Injectable } from '@nestjs/common'

import { RequestNumbersReader } from '@/modules/discovery/application/ports/request-numbers-reader.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { RequestPeriods } from '@/modules/discovery/application/ports/request-numbers-reader.js'

/** How a pharmacy answers (FR-PHA-040). Never for patients or other pharmacies. */
@Injectable()
export class RequestCounts {
  constructor(
    private readonly reader: RequestNumbersReader,
    private readonly directory: PharmacyDirectory,
  ) {}

  async of(pharmacyId: string): Promise<RequestPeriods> {
    // An administrator can ask for any. Zeros would look like a pharmacy that gets nothing.
    const cards = await this.directory.cards([pharmacyId])
    if (!cards.has(pharmacyId)) throw new DomainError('not-found', 'No such pharmacy')
    return this.reader.of(pharmacyId)
  }
}
