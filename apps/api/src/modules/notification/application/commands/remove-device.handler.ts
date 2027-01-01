import { Injectable } from '@nestjs/common'

import { AlertDevices } from '@/modules/notification/application/ports/alert-devices.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

/** An own device gets no alerts any more, and what we knew about it is deleted. */
@Injectable()
export class RemoveDeviceHandler {
  constructor(
    private readonly devices: AlertDevices,
    private readonly transactions: Transactions,
  ) {}

  async execute(accountId: string, deviceId: string): Promise<void> {
    const isRemoved = await this.transactions.run(async () =>
      this.devices.remove(accountId, deviceId),
    )
    if (!isRemoved) throw new DomainError('not-found', 'This person has no such device')
  }
}
