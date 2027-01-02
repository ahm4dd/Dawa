import { alertOverview } from '@dawa/contracts'
import { Controller, Get } from '@nestjs/common'

import { Allow } from '@/app/access/allow.js'
import { Answers } from '@/app/http/shapes.js'
import { AlertOverviewQuery } from '@/modules/notification/application/queries/alert-overview.js'

import type { AlertOverview } from '@dawa/contracts'

/** Of all pharmacies together, so only for those who may see every one of them (SRS §5.13). */
@Controller('v1/overview/alerts')
@Allow('metrics.view')
export class AlertOverviewController {
  constructor(private readonly overview: AlertOverviewQuery) {}

  @Get()
  @Answers(alertOverview)
  async read(): Promise<AlertOverview> {
    const { unreachedPharmacies, ...counts } = await this.overview.lastDay()
    return { ...counts, unreachedPharmacies: [...unreachedPharmacies] }
  }
}
