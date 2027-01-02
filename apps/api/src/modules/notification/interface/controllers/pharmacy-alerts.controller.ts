import { pharmacyAlerts } from '@dawa/contracts'
import { Controller, Get, Param } from '@nestjs/common'

import { Allow } from '@/app/access/allow.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { AlertReachQuery } from '@/modules/notification/application/queries/alert-reach.js'

import type { PharmacyAlertState } from '@dawa/contracts'

/** For everybody who works there. It does not say whose device it is. */
@Controller('v1/pharmacies/:pharmacyId/alerts')
@Allow('pharmacy.serve')
export class PharmacyAlertsController {
  constructor(private readonly reach: AlertReachQuery) {}

  @Get()
  @Answers(pharmacyAlerts)
  async read(@Param('pharmacyId', ID) pharmacyId: string): Promise<PharmacyAlertState> {
    return { reach: await this.reach.at(pharmacyId) }
  }
}
