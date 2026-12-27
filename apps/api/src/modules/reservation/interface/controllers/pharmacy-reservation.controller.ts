import {
  declineBody,
  done,
  pharmacyEndedReservationList,
  pharmacyReservationList,
  pickup,
  pickupBody,
} from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common'

import { ActingMember, Allow } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { CollectReservationHandler } from '@/modules/reservation/application/commands/collect-reservation.handler.js'
import { ConfirmReservationHandler } from '@/modules/reservation/application/commands/confirm-reservation.handler.js'
import { DeclineReservationHandler } from '@/modules/reservation/application/commands/decline-reservation.handler.js'
import { ReservationViews } from '@/modules/reservation/application/queries/reservation-views.js'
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
    private readonly declineReservation: DeclineReservationHandler,
    private readonly confirmReservation: ConfirmReservationHandler,
    private readonly collectReservation: CollectReservationHandler,
    private readonly views: ReservationViews,
  ) {}

  @Get('reservations')
  @Answers(pharmacyReservationList)
  async list(@Param('pharmacyId', ID) pharmacyId: string): Promise<PharmacyReservation[]> {
    const views = await this.views.listForPharmacy(pharmacyId)
    return views.map(({ id, medicines, state, reservedAt }) => ({
      id,
      medicines: [...medicines],
      state: state === 'CONFIRMED' ? 'confirmed' : 'pending',
      reservedAt: reservedAt.toISOString(),
    }))
  }

  @Get('reservations/ended')
  @Answers(pharmacyEndedReservationList)
  async listEnded(
    @Param('pharmacyId', ID) pharmacyId: string,
  ): Promise<PharmacyEndedReservation[]> {
    const views = await this.views.listEndedForPharmacy(pharmacyId)
    return views.map(({ id, medicines, state, endedAt }) => ({
      id,
      medicines: [...medicines],
      state: state === 'COLLECTED' ? 'collected' : ENDED_STATES[state],
      endedAt: endedAt.toISOString(),
    }))
  }

  @Post('reservations/:reservationId/decline')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async decline(
    @ActingMember() member: Member,
    @Param('reservationId', ID) reservationId: string,
    @Body({ schema: declineBody }) body: DeclineBody,
  ): Promise<Done> {
    await this.declineReservation.execute(member, reservationId, REASONS[body.reason])
    return { done: true }
  }

  @Post('reservations/:reservationId/confirm')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async confirm(
    @ActingMember() member: Member,
    @Param('reservationId', ID) reservationId: string,
  ): Promise<Done> {
    await this.confirmReservation.execute(member, reservationId)
    return { done: true }
  }

  /** A POST, so that the code does not end up in an address or a log. */
  @Post('pickup-lookup')
  @Answers(pickup)
  @HttpCode(200)
  async lookUp(
    @Param('pharmacyId', ID) pharmacyId: string,
    @Body({ schema: pickupBody }) body: PickupBody,
  ): Promise<Pickup> {
    const { id, medicines } = await this.views.findByCode(pharmacyId, body.code)
    return { reservationId: id, medicines: [...medicines] }
  }

  @Post('reservations/:reservationId/collect')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async collect(
    @ActingMember() member: Member,
    @Param('reservationId', ID) reservationId: string,
    @Body({ schema: pickupBody }) body: PickupBody,
  ): Promise<Done> {
    await this.collectReservation.execute(member, reservationId, body.code)
    return { done: true }
  }
}
