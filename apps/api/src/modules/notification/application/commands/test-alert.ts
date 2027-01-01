import { Injectable } from '@nestjs/common'

import { Alerts } from '@/modules/notification/application/ports/alerts.js'
import { Jobs } from '@/shared-kernel/jobs.js'
import { Time } from '@/shared-kernel/time.js'

import { DELIVER_ALERT } from './deliver-alert.job.js'

/** Somebody stands there and waits. What comes later only confuses. */
const TEST_MS = 2 * 60_000

/** Shared by the two ways to get a test alert. Runs in the transaction of its caller. */
@Injectable()
export class TestAlert {
  constructor(
    private readonly alerts: Alerts,
    private readonly jobs: Jobs,
    private readonly time: Time,
  ) {}

  async sendTo(deviceId: string): Promise<void> {
    const now = await this.time.now()
    const alertId = await this.alerts.addTest(deviceId, now, new Date(now.getTime() + TEST_MS))
    await this.jobs.add(DELIVER_ALERT, { alertId })
  }
}
