import { Injectable } from '@nestjs/common'

import { LiveService } from '@/app/live/live.service.js'
import { PharmacyDirectory } from '@/modules/pharmacy/application/pharmacy-directory.js'
import { isPaused } from '@/modules/pharmacy/domain/pause.js'
import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  KnownPharmacy,
  PharmacyCard,
} from '@/modules/pharmacy/application/pharmacy-directory.js'
import type { Pause } from '@/modules/pharmacy/domain/pause.js'

export interface PharmacyProfileView {
  readonly card: PharmacyCard
  /** Null when it is not paused. `until` is null when somebody has to resume. */
  readonly pause: { readonly until: Date | null } | null
}

@Injectable()
export class PharmacyService {
  constructor(
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
  ) {}

  async list(): Promise<KnownPharmacy[]> {
    return this.directory.list()
  }

  /** What a pharmacy sees of itself. */
  async profile(pharmacyId: string): Promise<PharmacyProfileView> {
    const found = await this.directory.find(pharmacyId)
    if (!found) throw unknownPharmacy()
    return {
      card: found,
      pause: isPaused(found, new Date()) ? { until: found.pausedUntil } : null,
    }
  }

  /** No new requests for some minutes, or until resumed. Reservations still arrive (FR-PHA-022). */
  async pause(pharmacyId: string, minutes: number | null): Promise<void> {
    const now = new Date()
    await this.#setPause(pharmacyId, {
      pausedAt: now,
      pausedUntil: minutes === null ? null : minutesAfter(now, minutes),
    })
  }

  async resume(pharmacyId: string): Promise<void> {
    await this.#setPause(pharmacyId, { pausedAt: null, pausedUntil: null })
  }

  /** Only the pharmacy itself hears about its pause. */
  async #setPause(pharmacyId: string, pause: Pause): Promise<void> {
    await this.transactions.run(async () => {
      if (!(await this.directory.setPause(pharmacyId, pause))) throw unknownPharmacy()
      await this.live.publish([`pharmacy:${pharmacyId}`])
    })
  }
}

const unknownPharmacy = (): DomainError => new DomainError('not-found', 'No such pharmacy')
