import { Injectable } from '@nestjs/common'

import { AlertDeviceReader } from '@/modules/notification/application/ports/alert-device-reader.js'
import { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { AlertDeviceView } from '@/modules/notification/application/ports/alert-device-reader.js'

export interface AlertDevicesView {
  readonly serverKey: string | null
  readonly devices: readonly AlertDeviceView[]
}

/** On which devices a person gets alerts, and whether they arrive (FR-NOT-014). */
@Injectable()
export class AlertDeviceViews {
  constructor(
    private readonly reader: AlertDeviceReader,
    private readonly push: PushGateway,
    private readonly parameters: Parameters,
  ) {}

  async listFor(accountId: string): Promise<AlertDevicesView> {
    const { serverKey } = this.push
    const { workingHours } = await this.parameters.current()
    return { serverKey, devices: await this.reader.list(accountId, serverKey, workingHours) }
  }
}
