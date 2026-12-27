import { Injectable } from '@nestjs/common'

import { Counter } from '@/modules/reservation/application/commands/counter.js'

import type { Member } from '@/shared-kernel/actor.js'

/** The patient has come, and takes nothing (FR-RES-023). */
@Injectable()
export class LeaveReservationHandler {
  constructor(private readonly counter: Counter) {}

  async execute(member: Member, reservationId: string, typed: string): Promise<void> {
    await this.counter.end(member, reservationId, typed, (reservation, code) =>
      reservation.leave(member.accountId, code),
    )
  }
}
