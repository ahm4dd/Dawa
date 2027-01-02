import { Injectable } from '@nestjs/common'

import { FailedHold } from '@/modules/reservation/application/commands/failed-hold.js'

import type { DeclineReason } from '@/modules/reservation/domain/aggregates/reservation.js'
import type { Member } from '@/shared-kernel/actor.js'

/** The pharmacy cannot hold it (FR-RES-007). */
@Injectable()
export class DeclineReservationHandler {
  constructor(private readonly failedHold: FailedHold) {}

  async execute(member: Member, reservationId: string, reason: DeclineReason): Promise<void> {
    await this.failedHold.end(member, reservationId, (reservation) =>
      reservation.decline(member.accountId, reason),
    )
  }
}
