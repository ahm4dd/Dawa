import { Injectable } from '@nestjs/common'

import { RequestAlerts } from '@/modules/discovery/index.js'
import { PharmacyAlerts } from '@/modules/pharmacy/index.js'
import { ReservationAlerts } from '@/modules/reservation/index.js'

import type { Work } from '@/modules/notification/application/ports/alerts.js'
import type { AlertContent } from '@/modules/notification/application/ports/push-gateway.js'

/** Whether an alert is still worth something. Asked when it is written and again before it goes out. */
@Injectable()
export class AlertNeed {
  constructor(
    private readonly pharmacies: PharmacyAlerts,
    private readonly requests: RequestAlerts,
    private readonly reservations: ReservationAlerts,
  ) {}

  /** Until when somebody can do something about it. Undefined if there is nothing to do any more. */
  async until(work: Work): Promise<Date | undefined> {
    if (work.kind === 'reservation') return this.reservations.waitsUntil(work.reservationId)
    if (work.kind === 'recall') {
      return this.reservations.recallMattersUntil(work.recallId, work.pharmacyId)
    }
    if (work.kind === 'check') {
      const [open] = await this.pharmacies.listOpen(work.pharmacyId)
      return open?.until
    }
    // A pharmacy that is closed or paused is left in peace (FR-NOT-032). Its reservations go on.
    if (!(await this.pharmacies.takesRequests(work.pharmacyId))) return undefined
    return this.requests.waitsUntil(work.requestId, work.pharmacyId)
  }

  /**
   * What this person is told. Undefined if it is over, or if they do not work there any more: a phone
   * belongs to a person and not to a pharmacy (CR-37).
   */
  async contentFor(accountId: string, work: Work): Promise<AlertContent | undefined> {
    const pharmacy = await this.pharmacies.numberFor(accountId, work.pharmacyId)
    if (pharmacy === undefined || !(await this.until(work))) return undefined
    return { kind: work.kind, pharmacy }
  }
}
