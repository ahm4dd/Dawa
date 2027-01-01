import { Injectable } from '@nestjs/common'

import { JobQueue } from '@/app/jobs/job-queue.js'
import { DeliverAlertHandler } from '@/modules/notification/application/commands/deliver-alert.handler.js'
import { DELIVER_ALERT } from '@/modules/notification/application/commands/deliver-alert.job.js'

/** After 5, 10 and 20 seconds. Alerts that matter longer get `P-45` tries (#44). */
const RETRIES = { times: 3, seconds: 5 }

@Injectable()
export class AlertDelivery {
  constructor(queue: JobQueue, deliver: DeliverAlertHandler) {
    queue.register(DELIVER_ALERT, RETRIES, async ({ alertId }) => deliver.execute(alertId))
  }
}
