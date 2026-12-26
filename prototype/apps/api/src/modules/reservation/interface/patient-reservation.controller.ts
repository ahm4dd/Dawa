import { reserveBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { DemoPatient, IdParam, JsonBody } from '@/app/http/input.js'
import { toPharmacyDetails } from '@/modules/pharmacy/index.js'
import { ReservationService } from '@/modules/reservation/application/reservation.service.js'

import { ENDED_STATES } from './ended-states.js'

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
export class PatientReservationController {
  constructor(private readonly reservations: ReservationService) {}

  @Post()
  async reserve(
    @DemoPatient() patientId: string,
    @JsonBody(reserveBody) body: ReserveBody,
  ): Promise<Created> {
    return { id: await this.reservations.reserve(patientId, body.requestId, body.pharmacyId) }
  }

  @Get()
  async list(@DemoPatient() patientId: string): Promise<PatientReservation[]> {
    const views = await this.reservations.listForPatient(patientId)
    return views.map(({ id, requestId, pharmacy, state, pickupCode }) => ({
      id,
      requestId,
      pharmacy: toPharmacyDetails(pharmacy),
      state: STATES[state],
      pickupCode: state === 'CONFIRMED' ? pickupCode : null,
    }))
  }

  @Get('ended')
  async listEnded(@DemoPatient() patientId: string): Promise<PatientEndedReservation[]> {
    const views = await this.reservations.listEndedForPatient(patientId)
    return views.map(({ id, requestId, pharmacy, state, endedAt }) => ({
      id,
      requestId,
      pharmacy,
      state: ENDED_STATES[state],
      endedAt: endedAt.toISOString(),
    }))
  }

  @Post(':reservationId/cancel')
  @HttpCode(200)
  async cancel(
    @DemoPatient() patientId: string,
    @IdParam('reservationId') reservationId: string,
  ): Promise<Done> {
    await this.reservations.cancel(patientId, reservationId)
    return { done: true }
  }
}
