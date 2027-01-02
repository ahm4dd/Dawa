import { Injectable } from '@nestjs/common'

import { Clock } from '@/app/clock/clock.js'
import { failureOf } from '@/app/logging/failure.js'
import { EndOverdueReservationHandler } from '@/modules/reservation/application/commands/end-overdue-reservation.handler.js'
import { ReservationViews } from '@/modules/reservation/application/queries/reservation-views.js'

/** Ends the reservations that nobody has set aside or collected in time (FR-RES-010, FR-RES-015). */
@Injectable()
export class ReservationClock extends Clock {
  constructor(
    private readonly views: ReservationViews,
    private readonly endOverdue: EndOverdueReservationHandler,
  ) {
    super()
  }

  protected async round(): Promise<void> {
    for (const overdue of await this.views.listOverdue()) {
      try {
        await this.endOverdue.execute(overdue)
      } catch (error) {
        // One reservation must not stop the others.
        const msg = 'A reservation whose time is over could not be ended'
        this.logger.error({ msg, err: failureOf(error) })
      }
    }
  }
}
