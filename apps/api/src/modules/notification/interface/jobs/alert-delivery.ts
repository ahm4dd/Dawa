import { Injectable } from '@nestjs/common'

import { JobQueue } from '@/app/jobs/job-queue.js'
import { DeliverAlertHandler } from '@/modules/notification/application/commands/deliver-alert.handler.js'
import {
  DELIVER_ALERT,
  DELIVER_CHECK_ALERT,
  DELIVER_RESERVATION_ALERT,
} from '@/modules/notification/application/commands/deliver-alert.job.js'

/**
 * After 5, 10 and 20 seconds. This is for a test alert; for work, `P-45` says how often. Each one waits
 * for a push service, so a slow one must not hold up the others.
 */
const RETRIES = { times: 3, seconds: 5, atOnce: 5 }

@Injectable()
export class AlertDelivery {
  constructor(queue: JobQueue, deliver: DeliverAlertHandler) {
    for (const job of [DELIVER_ALERT, DELIVER_RESERVATION_ALERT, DELIVER_CHECK_ALERT]) {
      queue.register(job, RETRIES, async ({ alertId }) => deliver.execute(alertId))
    }
  }
}
