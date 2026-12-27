import { Injectable } from '@nestjs/common'

import { Clock } from '@/app/clock/clock.js'
import { failureOf } from '@/app/logging/failure.js'
import { LicenceService } from '@/modules/pharmacy/application/licence.service.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

/** Suspends the pharmacies whose licence has ended (FR-PHA-009). */
@Injectable()
export class LicenceClock extends Clock {
  constructor(private readonly licences: LicenceService) {
    super()
  }

  protected async round(): Promise<void> {
    for (const pharmacyId of await this.licences.listExpired()) {
      try {
        await this.licences.suspendExpired(pharmacyId)
      } catch (error) {
        // One pharmacy must not stop the others.
        if (error instanceof DomainError) continue
        const msg = 'A pharmacy whose licence has ended could not be suspended'
        this.logger.error({ msg, err: failureOf(error) })
      }
    }
  }
}
