import { Injectable } from '@nestjs/common'

import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { Jobs } from '@/shared-kernel/jobs.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { AlertNeed } from './alert-need.js'
import { AlertStaff } from './alert-staff.js'
import { REMIND_OF_RESERVATION } from './remind-of-reservation.job.js'

/** Tells the staff about a reservation, again and again until somebody decides (FR-NOT-016). */
@Injectable()
export class AlertAboutReservationHandler {
  constructor(
    private readonly need: AlertNeed,
    private readonly staff: AlertStaff,
    private readonly jobs: Jobs,
    private readonly parameters: Parameters,
    private readonly time: Time,
    private readonly transactions: Transactions,
  ) {}

  async execute(reservationId: string, pharmacyId: string, round = 1): Promise<void> {
    await this.transactions.run(async () => {
      const work = { kind: 'reservation', reservationId, pharmacyId } as const
      const until = await this.need.until(work)
      if (!until) return
      const { ringAgainMinutes } = await this.parameters.current()
      const next = minutesAfter(await this.time.now(), ringAgainMinutes)
      const isLast = next >= until
      // Over when the next one comes. So a phone that was off gets one of them and not all.
      await this.staff.about(work, isLast ? until : next, round)
      if (isLast) return
      const data = { reservationId, pharmacyId, round: String(round + 1) }
      await this.jobs.add(REMIND_OF_RESERVATION, data, { from: next })
    })
  }
}
