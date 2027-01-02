import { Injectable } from '@nestjs/common'

import { PharmacyDirectory } from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { endsSoon, participationOf } from '@/modules/pharmacy/domain/policies/licence.js'
import { isPaused } from '@/modules/pharmacy/domain/policies/pause.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Time } from '@/shared-kernel/time.js'

import type {
  NamedPharmacy,
  OpenCard,
} from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import type { RegisteredPharmacy } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import type { Participation, StateReason } from '@/modules/pharmacy/domain/policies/licence.js'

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
export class PharmacyViews {
  constructor(
    private readonly directory: PharmacyDirectory,
    private readonly reader: PharmacyReader,
    private readonly parameters: Parameters,
    private readonly time: Time,
  ) {}

  async list(): Promise<NamedPharmacy[]> {
    return this.directory.list()
  }

  /** With their licences, for administrators. */
  async listRegistered(): Promise<RegisteredPharmacy[]> {
    return this.reader.list()
  }

  /** What stands in its papers (FR-ADM-002). */
  async registration(pharmacyId: string): Promise<RegisteredPharmacy> {
    const found = await this.reader.findById(pharmacyId)
    if (!found) throw unknownPharmacy()
    return found
  }

  /** For the clock: those that take part although their licence has ended. */
  async listExpired(): Promise<string[]> {
    return this.reader.listExpired()
  }

  /** What a pharmacy sees of itself. */
  async profile(pharmacyId: string): Promise<PharmacyProfileView> {
    const found = await this.reader.findOwn(pharmacyId)
    const card = (await this.directory.cards([pharmacyId])).get(pharmacyId)
    if (!found || !card) throw unknownPharmacy()
    const { standing, licenceExpiresOn } = found
    const { licenceWarningDays, ringAgainMinutes } = await this.parameters.current()
    return {
      card,
      participation: participationOf(standing),
      reason: standing.reason,
      licenceEndsOn: endsSoon(standing, licenceWarningDays) ? licenceExpiresOn : null,
      pause: isPaused(found, await this.time.now()) ? { until: found.pausedUntil } : null,
      ringAgainMinutes,
    }
  }
}

const unknownPharmacy = (): DomainError => new DomainError('not-found', 'No such pharmacy')
