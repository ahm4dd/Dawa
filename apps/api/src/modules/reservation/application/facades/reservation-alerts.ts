import { Injectable } from '@nestjs/common'

import { Recalls } from '@/modules/catalogue/index.js'
import { ReservationReader } from '@/modules/reservation/application/ports/reservation-reader.js'

/** What the notification module needs to know of reservations. It changes nothing. */
@Injectable()
export class ReservationAlerts {
  constructor(
    private readonly reader: ReservationReader,
    private readonly recalls: Recalls,
  ) {}

  /** Until when the pharmacy can set it aside. Undefined if there is nothing to decide any more. */
  async waitsUntil(reservationId: string): Promise<Date | undefined> {
    return this.reader.waitsUntil(reservationId)
  }

  /** How long the pharmacy still holds what was recalled. Undefined if the recall has ended. */
  async recallMattersUntil(recallId: string, pharmacyId: string): Promise<Date | undefined> {
    const medicineId = await this.recalls.medicineOf(recallId)
    return medicineId === undefined ? undefined : this.reader.holdsUntil(medicineId, pharmacyId)
  }
}
