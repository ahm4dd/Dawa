import { Injectable } from '@nestjs/common'

import { AlertDevices } from '@/modules/notification/application/ports/alert-devices.js'
import { Alerts, NOT_NEEDED } from '@/modules/notification/application/ports/alerts.js'
import { PushFailure } from '@/modules/notification/application/ports/push-failure.js'
import { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'
import { Receipts } from '@/modules/notification/application/ports/receipts.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { AlertNeed } from './alert-need.js'

import type { ReadyAlert } from '@/modules/notification/application/ports/alerts.js'
import type { AlertContent } from '@/modules/notification/application/ports/push-gateway.js'

/**
 * Sends one alert to one device. It can run twice, and after a crash a device can get an alert a
 * second time: it then takes the place of the first one on the screen.
 */
@Injectable()
export class DeliverAlertHandler {
  constructor(
    private readonly alerts: Alerts,
    private readonly devices: AlertDevices,
    private readonly push: PushGateway,
    private readonly receipts: Receipts,
    private readonly need: AlertNeed,
    private readonly time: Time,
    private readonly transactions: Transactions,
  ) {}

  async execute(alertId: string): Promise<void> {
    const { token, hash } = this.receipts.create()
    const ready = await this.transactions.run(async () => this.#take(alertId, hash))
    if (!ready) return
    const { deviceId, to, expiresAt, content } = ready
    const now = await this.time.now()
    const seconds = Math.ceil((expiresAt.getTime() - now.getTime()) / 1000)
    if (seconds <= 0) return
    let outcome: 'taken' | 'gone'
    try {
      outcome = await this.push.send(to, { ...content, token }, seconds)
    } catch (error) {
      const reason = error instanceof PushFailure ? error.reason : 'unexpected'
      await this.transactions.run(async () => this.alerts.markFailed(alertId, reason))
      // The queue tries it again.
      throw error
    }
    await this.transactions.run(async () => {
      if (outcome === 'taken') return this.alerts.markSent(alertId)
      // The device before its alert, like everybody else who locks both.
      await this.devices.markBroken(deviceId)
      await this.alerts.markFailed(alertId, outcome)
    })
  }

  /** What may go out now. What nobody needs any more is written down, and not sent (FR-NOT-032). */
  async #take(
    alertId: string,
    hash: string,
  ): Promise<(ReadyAlert & { readonly content: AlertContent }) | undefined> {
    const alert = await this.alerts.take(alertId, hash)
    if (!alert) return undefined
    const { about, accountId } = alert
    const content = about.kind === 'test' ? about : await this.need.contentFor(accountId, about)
    if (content) return { ...alert, content }
    await this.alerts.markFailed(alertId, NOT_NEEDED)
    return undefined
  }
}
