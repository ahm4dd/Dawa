import { Injectable } from '@nestjs/common'

import { OpenReservations } from '@/modules/pharmacy/application/ports/open-reservations.js'
import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

/**
 * Called by the clock (FR-PHA-009). One pharmacy in one transaction: a second one would lock
 * requests after a pharmacy, against the lock order (SAD §10.5).
 */
@Injectable()
export class SuspendExpiredHandler {
  constructor(
    private readonly pharmacies: PharmacyRepository,
    private readonly reservations: OpenReservations,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
    private readonly acting: ActingAs,
  ) {}

  async execute(pharmacyId: string): Promise<void> {
    await this.acting.asSystem(async () =>
      this.transactions.run(async () => {
        const pharmacy = await this.pharmacies.loadById(pharmacyId)
        if (!pharmacy?.endLicence()) throw justChanged()
        await this.reservations.endAt(pharmacyId)
        // Undoes what has begun: somebody was faster.
        if (!(await this.pharmacies.save(pharmacy))) throw justChanged()
        await this.live.publish([`pharmacy:${pharmacyId}`])
      }),
    )
  }
}

const justChanged = (): DomainError =>
  new DomainError('wrong-state', 'This pharmacy was changed a moment ago')
