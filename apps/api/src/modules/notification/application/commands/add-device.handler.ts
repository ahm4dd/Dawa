import { Injectable } from '@nestjs/common'

import { AlertDevices } from '@/modules/notification/application/ports/alert-devices.js'
import { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import { TestAlert } from './test-alert.js'

import type { NewDevice } from '@/modules/notification/application/ports/alert-devices.js'

/** Each alert goes to every device of a person, so a mistake must not fill the table. */
export const MOST_DEVICES = 10

/** A browser of the person gets alerts from now on, and a first one at once (FR-NOT-014). */
@Injectable()
export class AddDeviceHandler {
  constructor(
    private readonly devices: AlertDevices,
    private readonly push: PushGateway,
    private readonly test: TestAlert,
    private readonly transactions: Transactions,
  ) {}

  async execute(device: NewDevice): Promise<string> {
    if (!this.push.knows(device.endpoint)) {
      throw new DomainError('push-unknown', 'Not the address of a known push service')
    }
    // The browser would be subscribed to a server that nobody is any more.
    if (device.serverKey !== this.push.serverKey) {
      throw new DomainError('wrong-state', 'Subscribed with an old key of this server')
    }
    return this.transactions.run(async () => {
      const others = await this.devices.countOthers(device.accountId, device.endpoint)
      if (others >= MOST_DEVICES) {
        throw new DomainError('too-many-devices', `More than ${MOST_DEVICES} devices`)
      }
      const id = await this.devices.save(device)
      await this.test.sendTo(id)
      return id
    })
  }
}
