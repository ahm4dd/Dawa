import { Injectable } from '@nestjs/common'

import { FailedHold } from '@/modules/reservation/application/commands/failed-hold.js'

import type { DeclineReason } from '@/modules/reservation/domain/aggregates/reservation.js'
import type { Member } from '@/shared-kernel/actor.js'

/** The pharmacy has set it aside, and cannot keep it after all (FR-RES-020). */
@Injectable()
export class CallOffReservationHandler {
  constructor(private readonly failedHold: FailedHold) {}

  async execute(member: Member, reservationId: string, reason: DeclineReason): Promise<void> {
    await this.failedHold.end(member, reservationId, (reservation) =>
      reservation.callOff(member.accountId, reason),
    )
  }
}
