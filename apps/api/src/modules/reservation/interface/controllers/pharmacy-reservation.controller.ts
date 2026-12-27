import { declineBody, pickupBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { ActingMember, Allow } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { IdParam, JsonBody } from '@/app/http/input.js'
import { ReservationViews } from '@/modules/reservation/application/queries/reservation-views.js'
import { ReservationService } from '@/modules/reservation/application/reservation.service.js'
import { ENDED_STATES } from '@/modules/reservation/interface/mappers/ended-states.js'

import type { Member } from '@/shared-kernel/actor.js'
import type {
  DeclineBody,
  Done,
  PharmacyEndedReservation,
  PharmacyReservation,
  Pickup,
  PickupBody,
} from '@dawa/contracts'

const REASONS = {
  'out-of-stock': 'OUT_OF_STOCK',
  'cannot-hold': 'CANNOT_HOLD',
  'other': 'OTHER',
} as const

@Controller('v1/pharmacies/:pharmacyId')
@Allow('pharmacy.serve')
export class PharmacyReservationController {
  constructor(
    private readonly reservations: ReservationService,
    private readonly views: ReservationViews,
  ) {}

  @Get('reservations')
  async list(@IdParam('pharmacyId') pharmacyId: string): Promise<PharmacyReservation[]> {
    const views = await this.views.listForPharmacy(pharmacyId)
    return views.map(({ id, medicines, state, reservedAt }) => ({
      id,
      medicines: [...medicines],
      state: state === 'CONFIRMED' ? 'confirmed' : 'pending',
      reservedAt: reservedAt.toISOString(),
    }))
  }

  @Get('reservations/ended')
  async listEnded(@IdParam('pharmacyId') pharmacyId: string): Promise<PharmacyEndedReservation[]> {
    const views = await this.views.listEndedForPharmacy(pharmacyId)
    return views.map(({ id, medicines, state, endedAt }) => ({
      id,
      medicines: [...medicines],
      state: state === 'COLLECTED' ? 'collected' : ENDED_STATES[state],
      endedAt: endedAt.toISOString(),
    }))
  }

  @Post('reservations/:reservationId/decline')
  @HttpCode(200)
  @Once()
  async decline(
    @ActingMember() member: Member,
    @IdParam('reservationId') reservationId: string,
    @JsonBody(declineBody) body: DeclineBody,
  ): Promise<Done> {
    await this.reservations.decline(member, reservationId, REASONS[body.reason])
    return { done: true }
  }

  @Post('reservations/:reservationId/confirm')
  @HttpCode(200)
  @Once()
  async confirm(
    @ActingMember() member: Member,
    @IdParam('reservationId') reservationId: string,
  ): Promise<Done> {
    await this.reservations.confirm(member, reservationId)
    return { done: true }
  }

  /** A POST, so that the code does not end up in an address or a log. */
  @Post('pickup-lookup')
  @HttpCode(200)
  async lookUp(
    @IdParam('pharmacyId') pharmacyId: string,
    @JsonBody(pickupBody) body: PickupBody,
  ): Promise<Pickup> {
    const { id, medicines } = await this.reservations.lookUp(pharmacyId, body.code)
    return { reservationId: id, medicines: [...medicines] }
  }

  @Post('reservations/:reservationId/collect')
  @HttpCode(200)
  @Once()
  async collect(
    @ActingMember() member: Member,
    @IdParam('reservationId') reservationId: string,
    @JsonBody(pickupBody) body: PickupBody,
  ): Promise<Done> {
    await this.reservations.collect(member, reservationId, body.code)
    return { done: true }
  }
}
