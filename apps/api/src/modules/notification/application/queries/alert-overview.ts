import { Injectable } from '@nestjs/common'

import { AlertOverviewReader } from '@/modules/notification/application/ports/alert-overview-reader.js'
import { PushGateway } from '@/modules/notification/application/ports/push-gateway.js'

import { AlertReachQuery } from './alert-reach.js'

import type { AlertCounts } from '@/modules/notification/application/ports/alert-overview-reader.js'

export interface AlertOverviewView extends AlertCounts {
  readonly isOn: boolean
  /** Their numbers. */
  readonly unreachedPharmacies: readonly number[]
}

@Injectable()
export class AlertOverviewQuery {
  constructor(
    private readonly reader: AlertOverviewReader,
    private readonly push: PushGateway,
    private readonly reach: AlertReachQuery,
  ) {}

  async lastDay(): Promise<AlertOverviewView> {
    const { serverKey } = this.push
    return {
      isOn: serverKey !== null,
      unreachedPharmacies: await this.reach.listUnreached(),
      ...(await this.reader.lastDay(serverKey)),
    }
  }
}
