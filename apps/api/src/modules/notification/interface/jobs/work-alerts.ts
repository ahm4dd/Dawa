import { Injectable } from '@nestjs/common'

import { JobQueue } from '@/app/jobs/job-queue.js'
import { REQUEST_SENT } from '@/modules/discovery/index.js'
import { AlertAboutRecallHandler } from '@/modules/notification/application/commands/alert-about-recall.handler.js'
import { AlertAboutRequestHandler } from '@/modules/notification/application/commands/alert-about-request.handler.js'
import { AlertAboutReservationHandler } from '@/modules/notification/application/commands/alert-about-reservation.handler.js'
import { REMIND_OF_RESERVATION } from '@/modules/notification/application/commands/remind-of-reservation.job.js'
import { RECALL_CONCERNS_PHARMACY, RESERVATION_MADE } from '@/modules/reservation/index.js'

/** They only write into our own database. After 1, 2, 4, 8 and 16 seconds. */
const RETRIES = { times: 5, seconds: 1 }

/** What the other modules tell this one: that there is work at a pharmacy. */
@Injectable()
export class WorkAlerts {
  constructor(
    queue: JobQueue,
    request: AlertAboutRequestHandler,
    reservation: AlertAboutReservationHandler,
    recall: AlertAboutRecallHandler,
  ) {
    queue.register(REQUEST_SENT, RETRIES, async ({ requestId, pharmacyId }) =>
      request.execute(requestId, pharmacyId),
    )
    queue.register(RESERVATION_MADE, RETRIES, async ({ reservationId, pharmacyId }) =>
      reservation.execute(reservationId, pharmacyId),
    )
    queue.register(REMIND_OF_RESERVATION, RETRIES, async ({ reservationId, pharmacyId, round }) =>
      reservation.execute(reservationId, pharmacyId, Number(round)),
    )
    queue.register(RECALL_CONCERNS_PHARMACY, RETRIES, async ({ recallId, pharmacyId }) =>
      recall.execute(recallId, pharmacyId),
    )
  }
}
