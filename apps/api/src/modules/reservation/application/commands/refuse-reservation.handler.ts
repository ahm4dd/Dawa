import { Injectable } from '@nestjs/common'

import { Counter } from '@/modules/reservation/application/commands/counter.js'

import type { RefusalReason } from '@/modules/reservation/domain/aggregates/reservation.js'
import type { Member } from '@/shared-kernel/actor.js'

/**
 * The pharmacist does not hand it over (FR-RES-022, DR-17). The offer stays: whoever comes back with
 * a prescription can reserve there again.
 */
@Injectable()
export class RefuseReservationHandler {
  constructor(private readonly counter: Counter) {}

  async execute(
    member: Member,
    reservationId: string,
    typed: string,
    reason: RefusalReason,
  ): Promise<void> {
    await this.counter.end(member, reservationId, typed, (reservation, code) =>
      reservation.refuse(member.accountId, code, reason),
    )
  }
}
