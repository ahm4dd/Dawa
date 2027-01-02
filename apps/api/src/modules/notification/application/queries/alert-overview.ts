import { Injectable } from '@nestjs/common'

import { AlertOverviewReader } from '@/modules/notification/application/ports/alert-overview-reader.js'
import { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'

import type { AlertCounts } from '@/modules/notification/application/ports/alert-overview-reader.js'

export interface AlertOverviewView extends AlertCounts {
  readonly isOn: boolean
}

@Injectable()
export class AlertOverviewQuery {
  constructor(
    private readonly reader: AlertOverviewReader,
    private readonly push: PushGateway,
  ) {}

  async lastDay(): Promise<AlertOverviewView> {
    const { serverKey } = this.push
    return { isOn: serverKey !== null, ...(await this.reader.lastDay(serverKey)) }
  }
}
