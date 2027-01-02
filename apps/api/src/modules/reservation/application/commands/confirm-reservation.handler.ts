import { Injectable } from '@nestjs/common'

import { ReservationLock } from '@/modules/reservation/application/commands/reservation-lock.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'
import { notWaiting } from '@/modules/reservation/domain/aggregates/reservation.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { Member } from '@/shared-kernel/actor.js'

/** The pharmacy has put the medicines aside. */
@Injectable()
export class ConfirmReservationHandler {
  constructor(
    private readonly lock: ReservationLock,
    private readonly reservations: ReservationRepository,
    private readonly parameters: Parameters,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  async execute(member: Member, reservationId: string): Promise<void> {
    await this.transactions.run(async () => {
      const reservation = await this.lock.atPharmacy(reservationId, member.pharmacyId)
      if (!reservation) throw notWaiting()
      const { holdMinutes, reminderMinutes, version } = await this.parameters.current()
      reservation.confirm(member.accountId, {
        minutes: holdMinutes,
        reminderMinutes,
        paramVersion: version,
      })
      await this.reservations.save(reservation)
      await this.live.publish([`patient:${reservation.patientId}`, `pharmacy:${member.pharmacyId}`])
    })
  }
}
