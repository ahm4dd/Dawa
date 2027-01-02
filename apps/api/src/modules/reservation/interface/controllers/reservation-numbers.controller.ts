import { reservationNumbers } from '@dawa/contracts'
import { Controller, Get, Param, UseGuards } from '@nestjs/common'

import { Allow } from '@/app/access/allow.js'
import { OwnNumbersGuard } from '@/app/access/own-numbers.guard.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { ReservationCounts } from '@/modules/reservation/application/queries/reservation-counts.js'

import type { ReservationNumbers } from '@dawa/contracts'

@Controller('v1/pharmacies/:pharmacyId/reservations/numbers')
@Allow('metrics.view')
@UseGuards(OwnNumbersGuard)
export class ReservationNumbersController {
  constructor(private readonly counts: ReservationCounts) {}

  @Get()
  @Answers(reservationNumbers)
  async read(@Param('pharmacyId', ID) pharmacyId: string): Promise<ReservationNumbers> {
    return this.counts.of(pharmacyId)
  }
}
