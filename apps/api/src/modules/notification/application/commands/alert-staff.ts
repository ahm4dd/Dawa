import { Injectable } from '@nestjs/common'

import { Alerts } from '@/modules/notification/application/ports/alerts.js'
import { PharmacyAlerts } from '@/modules/pharmacy/index.js'
import { Jobs } from '@/shared-kernel/jobs.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Time } from '@/shared-kernel/time.js'

import {
  DELIVER_ALERT,
  DELIVER_CHECK_ALERT,
  DELIVER_RESERVATION_ALERT,
} from './deliver-alert.job.js'

import type { Work } from '@/modules/notification/application/ports/alerts.js'

/**
 * A medicine that waits to be set aside does not stand in line behind requests (FR-NOT-031), and
 * neither does a recall.
 */
const JOBS = {
  request: DELIVER_ALERT,
  reservation: DELIVER_RESERVATION_ALERT,
  recall: DELIVER_RESERVATION_ALERT,
  check: DELIVER_CHECK_ALERT,
} as const

/**
 * One alert for each device of everybody who works there. Shared by the kinds of work, and runs in
 * the transaction of its caller. Called twice, it does nothing the second time.
 */
@Injectable()
export class AlertStaff {
  constructor(
    private readonly alerts: Alerts,
    private readonly pharmacies: PharmacyAlerts,
    private readonly jobs: Jobs,
    private readonly parameters: Parameters,
    private readonly time: Time,
  ) {}

  async about(work: Work, expiresAt: Date, round = 1): Promise<void> {
    const staff = await this.pharmacies.staffOf(work.pharmacyId)
    const now = await this.time.now()
    const alertIds = await this.alerts.add(work, staff, { now, expiresAt, round })
    if (alertIds.length === 0) return
    const { alertRetries: retries } = await this.parameters.current()
    const job = JOBS[work.kind]
    for (const alertId of alertIds) await this.jobs.add(job, { alertId }, { retries })
  }
}
