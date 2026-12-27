import { Injectable } from '@nestjs/common'

import { Counter } from '@/modules/reservation/application/commands/counter.js'

import type { Member } from '@/shared-kernel/actor.js'

/** The patient has the medicine. The code is needed again, so it works exactly once. */
@Injectable()
export class CollectReservationHandler {
  constructor(private readonly counter: Counter) {}

  async execute(member: Member, reservationId: string, typed: string): Promise<void> {
    await this.counter.end(member, reservationId, typed, (reservation, code) =>
      reservation.collect(member.accountId, code),
    )
  }
}
