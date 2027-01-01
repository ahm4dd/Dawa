import { Injectable } from '@nestjs/common'

import { ReservationReader } from '@/modules/reservation/application/ports/reservation-reader.js'

/** What the notification module needs to know of reservations. It changes nothing. */
@Injectable()
export class ReservationAlerts {
  constructor(private readonly reader: ReservationReader) {}

  /** Until when the pharmacy can set it aside. Undefined if there is nothing to decide any more. */
  async waitsUntil(reservationId: string): Promise<Date | undefined> {
    return this.reader.waitsUntil(reservationId)
  }
}
