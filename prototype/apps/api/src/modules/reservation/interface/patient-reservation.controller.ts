import { reserveBody } from '@dawa/contracts'
import { Controller, Get, Post } from '@nestjs/common'

import { DemoPatient, JsonBody } from '@/app/http/input.js'
import { ReservationService } from '@/modules/reservation/application/reservation.service.js'

import type { Created, PatientReservation, ReserveBody } from '@dawa/contracts'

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
      pharmacy,
      state: STATES[state],
      pickupCode: state === 'CONFIRMED' ? pickupCode : null,
    }))
  }
}
