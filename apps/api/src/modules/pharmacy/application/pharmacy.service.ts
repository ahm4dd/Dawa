import { Injectable } from '@nestjs/common'

import { LiveService } from '@/app/live/live.service.js'
import { PharmacyDirectory } from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import { endsSoon, participationOf } from '@/modules/pharmacy/domain/licence.js'
import { isPaused } from '@/modules/pharmacy/domain/pause.js'
import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type {
  KnownPharmacy,
  OpenCard,
} from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import type { Participation, StateReason } from '@/modules/pharmacy/domain/licence.js'
import type { Pause } from '@/modules/pharmacy/domain/pause.js'
import type { Member } from '@/shared-kernel/actor.js'

export interface PharmacyProfileView {
  readonly card: OpenCard
  /** Null when it is not paused. `until` is null when somebody has to resume. */
  readonly pause: { readonly until: Date | null } | null
  readonly participation: Participation
  readonly reason: StateReason | null
  /** The last day of its licence, if that is close (FR-PHA-009). */
  readonly licenceEndsOn: string | null
  /** After how long a reservation that nobody has seen rings again (FR-NOT-016). */
  readonly ringAgainMinutes: number
}

@Injectable()
export class PharmacyService {
  constructor(
    private readonly directory: PharmacyDirectory,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
    private readonly parameters: Parameters,
  ) {}

  async list(): Promise<KnownPharmacy[]> {
    return this.directory.list()
  }

  /** What a pharmacy sees of itself. */
  async profile(pharmacyId: string): Promise<PharmacyProfileView> {
    const found = await this.directory.find(pharmacyId)
    const card = (await this.directory.cards([pharmacyId])).get(pharmacyId)
    if (!found || !card) throw unknownPharmacy()
    const { standing, licenceExpiresOn } = found
    const { licenceWarningDays, ringAgainMinutes } = await this.parameters.current()
    return {
      card,
      participation: participationOf(standing),
      reason: standing.reason,
      licenceEndsOn: endsSoon(standing, licenceWarningDays) ? licenceExpiresOn : null,
      pause: isPaused(found, new Date()) ? { until: found.pausedUntil } : null,
      ringAgainMinutes,
    }
  }

  /** No new requests for some minutes, or until resumed. Reservations still arrive (FR-PHA-022). */
  async pause(member: Member, minutes: number | null): Promise<void> {
    const now = new Date()
    await this.#setPause(member, {
      pausedAt: now,
      pausedUntil: minutes === null ? null : minutesAfter(now, minutes),
    })
  }

  async resume(member: Member): Promise<void> {
    await this.#setPause(member, { pausedAt: null, pausedUntil: null })
  }

  /** Only the pharmacy itself hears about its pause. */
  async #setPause(member: Member, pause: Pause): Promise<void> {
    await this.transactions.run(async () => {
      if (!(await this.directory.setPause(member, pause))) throw unknownPharmacy()
      await this.live.publish([`pharmacy:${member.pharmacyId}`])
    })
  }
}

const unknownPharmacy = (): DomainError => new DomainError('not-found', 'No such pharmacy')
