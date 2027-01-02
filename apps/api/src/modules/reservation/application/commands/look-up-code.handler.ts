import { Injectable } from '@nestjs/common'

import { PickupAttempts } from '@/modules/reservation/application/commands/pickup-attempts.js'
import { ReservationViews } from '@/modules/reservation/application/queries/reservation-views.js'

import type { PharmacyReservationView } from '@/modules/reservation/application/queries/reservation-views.js'
import type { Member } from '@/shared-kernel/actor.js'

/** Which reservation belongs to the code of this patient? It changes nothing, but it counts. */
@Injectable()
export class LookUpCodeHandler {
  constructor(
    private readonly attempts: PickupAttempts,
    private readonly views: ReservationViews,
  ) {}

  async execute(member: Member, typed: string): Promise<PharmacyReservationView> {
    return this.attempts.check(member, typed, async (code) =>
      this.views.findByCode(member.pharmacyId, code),
    )
  }
}
