import { Injectable } from '@nestjs/common'

import { AlertDevices } from '@/modules/notification/application/ports/alert-devices.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { TestAlert } from './test-alert.js'

/** One more test alert to an own device (FR-NOT-014). */
@Injectable()
export class TestDeviceHandler {
  constructor(
    private readonly devices: AlertDevices,
    private readonly test: TestAlert,
    private readonly transactions: Transactions,
  ) {}

  async execute(accountId: string, deviceId: string): Promise<void> {
    await this.transactions.run(async () => {
      const isOwn = await this.devices.isOwn(accountId, deviceId)
      if (!isOwn) throw new DomainError('not-found', 'This person has no such device')
      await this.test.sendTo(deviceId)
    })
  }
}
