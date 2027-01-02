import { requestNumbers } from '@dawa/contracts'
import { Controller, Get, Param, UseGuards } from '@nestjs/common'

import { Allow } from '@/app/access/allow.js'
import { OwnNumbersGuard } from '@/app/access/own-numbers.guard.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { RequestCounts } from '@/modules/discovery/application/queries/request-counts.js'

import type { RequestNumbers } from '@dawa/contracts'

@Controller('v1/pharmacies/:pharmacyId/broadcasts/numbers')
@Allow('metrics.view')
@UseGuards(OwnNumbersGuard)
export class RequestNumbersController {
  constructor(private readonly counts: RequestCounts) {}

  @Get()
  @Answers(requestNumbers)
  async read(@Param('pharmacyId', ID) pharmacyId: string): Promise<RequestNumbers> {
    return this.counts.of(pharmacyId)
  }
}
