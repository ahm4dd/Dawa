import {
  created,
  done,
  patientEndedReservationList,
  patientReservationList,
  reserveBody,
} from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common'

import { Allow, PatientId } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { toPharmacyDetails } from '@/modules/pharmacy/index.js'
import { ReservationViews } from '@/modules/reservation/application/queries/reservation-views.js'
import { ReservationService } from '@/modules/reservation/application/reservation.service.js'
import { ENDED_STATES } from '@/modules/reservation/interface/mappers/ended-states.js'

import type {
  Created,
  Done,
  PatientEndedReservation,
  PatientReservation,
  ReserveBody,
} from '@dawa/contracts'

const STATES = {
  PENDING_CONFIRMATION: 'pending',
  CONFIRMED: 'confirmed',
  COLLECTED: 'collected',
} as const

@Controller('v1/reservations')
@Allow('requests.manage')
export class PatientReservationController {
  constructor(
    private readonly reservations: ReservationService,
    private readonly views: ReservationViews,
  ) {}

  @Post()
  @Answers(created)
  @Once()
  async reserve(
    @PatientId() patientId: string,
    @Body({ schema: reserveBody }) body: ReserveBody,
  ): Promise<Created> {
    const { requestId, pharmacyId, lineIds } = body
    return { id: await this.reservations.reserve(patientId, requestId, pharmacyId, lineIds) }
  }

  @Get()
  @Answers(patientReservationList)
  async list(@PatientId() patientId: string): Promise<PatientReservation[]> {
    const views = await this.views.listForPatient(patientId)
    return views.map((view) => ({
      id: view.id,
      requestId: view.requestId,
      lineIds: [...view.lineIds],
      pharmacy: toPharmacyDetails(view.pharmacy),
      state: STATES[view.state],
      pickupCode: view.state === 'CONFIRMED' ? view.pickupCode : null,
      reservedAt: view.reservedAt.toISOString(),
      setAsideAt: view.setAsideAt?.toISOString() ?? null,
      collectedAt: view.collectedAt?.toISOString() ?? null,
    }))
  }

  @Get('ended')
  @Answers(patientEndedReservationList)
  async listEnded(@PatientId() patientId: string): Promise<PatientEndedReservation[]> {
    const views = await this.views.listEndedForPatient(patientId)
    return views.map((view) => ({
      id: view.id,
      requestId: view.requestId,
      lineIds: [...view.lineIds],
      pharmacy: view.pharmacy,
      state: ENDED_STATES[view.state],
      reservedAt: view.reservedAt.toISOString(),
      setAsideAt: view.setAsideAt?.toISOString() ?? null,
      endedAt: view.endedAt.toISOString(),
    }))
  }

  @Post(':reservationId/cancel')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async cancel(
    @PatientId() patientId: string,
    @Param('reservationId', ID) reservationId: string,
  ): Promise<Done> {
    await this.reservations.cancel(patientId, reservationId)
    return { done: true }
  }
}
