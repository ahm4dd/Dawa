import { Injectable } from '@nestjs/common'

import { Clock } from '@/app/clock/clock.js'
import { failureOf } from '@/app/logging/failure.js'
import { SuspendExpiredHandler } from '@/modules/pharmacy/application/commands/suspend-expired.handler.js'
import { PharmacyViews } from '@/modules/pharmacy/application/queries/pharmacy-views.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

/** Suspends the pharmacies whose licence has ended (FR-PHA-009). */
@Injectable()
export class LicenceClock extends Clock {
  constructor(
    private readonly pharmacies: PharmacyViews,
    private readonly suspendExpired: SuspendExpiredHandler,
  ) {
    super()
  }

  protected async round(): Promise<void> {
    for (const pharmacyId of await this.pharmacies.listExpired()) {
      try {
        await this.suspendExpired.execute(pharmacyId)
      } catch (error) {
        // One pharmacy must not stop the others.
        if (error instanceof DomainError) continue
        const msg = 'A pharmacy whose licence has ended could not be suspended'
        this.logger.error({ msg, err: failureOf(error) })
      }
    }
  }
}
