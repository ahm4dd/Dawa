import {
  declineBody,
  done,
  pharmacyEndedReservationList,
  pharmacyReservationList,
  pickup,
  pickupBody,
  refuseBody,
  collectBody,
} from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common'

import { ActingMember, Allow } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { CallOffReservationHandler } from '@/modules/reservation/application/commands/call-off-reservation.handler.js'
import { CollectReservationHandler } from '@/modules/reservation/application/commands/collect-reservation.handler.js'
import { ConfirmReservationHandler } from '@/modules/reservation/application/commands/confirm-reservation.handler.js'
import { DeclineReservationHandler } from '@/modules/reservation/application/commands/decline-reservation.handler.js'
import { LeaveReservationHandler } from '@/modules/reservation/application/commands/leave-reservation.handler.js'
import { LookUpCodeHandler } from '@/modules/reservation/application/commands/look-up-code.handler.js'
import { RefuseReservationHandler } from '@/modules/reservation/application/commands/refuse-reservation.handler.js'
import { ReservationViews } from '@/modules/reservation/application/queries/reservation-views.js'
import { ENDINGS_FOR_PHARMACY } from '@/modules/reservation/interface/mappers/ended-states.js'

import type { Member } from '@/shared-kernel/actor.js'
import type {
  CollectBody,
  DeclineBody,
  Done,
  PharmacyEndedReservation,
  PharmacyReservation,
  Pickup,
  PickupBody,
  RefuseBody,
} from '@dawa/contracts'

const REASONS = {
  'out-of-stock': 'OUT_OF_STOCK',
  'cannot-hold': 'CANNOT_HOLD',
  'other': 'OTHER',
} as const

const REFUSALS = {
  prescription: 'PRESCRIPTION',
  clinical: 'CLINICAL',
  other: 'OTHER',
} as const

@Controller('v1/pharmacies/:pharmacyId')
@Allow('pharmacy.serve')
export class PharmacyReservationController {
  constructor(
    private readonly declineReservation: DeclineReservationHandler,
    private readonly confirmReservation: ConfirmReservationHandler,
    private readonly callOffReservation: CallOffReservationHandler,
    private readonly collectReservation: CollectReservationHandler,
    private readonly refuseReservation: RefuseReservationHandler,
    private readonly leaveReservation: LeaveReservationHandler,
    private readonly lookUpCode: LookUpCodeHandler,
    private readonly views: ReservationViews,
  ) {}

  @Get('reservations')
  @Answers(pharmacyReservationList)
  async list(@Param('pharmacyId', ID) pharmacyId: string): Promise<PharmacyReservation[]> {
    const views = await this.views.listForPharmacy(pharmacyId)
    return views.map(({ id, medicines, state, reservedAt, endsAt }) => ({
      id,
      medicines: [...medicines],
      state: state === 'CONFIRMED' ? 'confirmed' : 'pending',
      reservedAt: reservedAt.toISOString(),
      endsAt: endsAt?.toISOString() ?? null,
    }))
  }

  @Get('reservations/ended')
  @Answers(pharmacyEndedReservationList)
  async listEnded(
    @Param('pharmacyId', ID) pharmacyId: string,
  ): Promise<PharmacyEndedReservation[]> {
    const views = await this.views.listEndedForPharmacy(pharmacyId)
    return views.map(({ id, medicines, ending, endedAt }) => ({
      id,
      medicines: [...medicines],
      state: ENDINGS_FOR_PHARMACY[ending],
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

  /** After it was set aside. Before that, it is declined. */
  @Post('reservations/:reservationId/call-off')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async callOff(
    @ActingMember() member: Member,
    @Param('reservationId', ID) reservationId: string,
    @Body({ schema: declineBody }) body: DeclineBody,
  ): Promise<Done> {
    await this.callOffReservation.execute(member, reservationId, REASONS[body.reason])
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
    @ActingMember() member: Member,
    @Body({ schema: pickupBody }) body: PickupBody,
  ): Promise<Pickup> {
    const { id, medicines } = await this.lookUpCode.execute(member, body.code)
    return { reservationId: id, medicines: [...medicines] }
  }

  @Post('reservations/:reservationId/collect')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async collect(
    @ActingMember() member: Member,
    @Param('reservationId', ID) reservationId: string,
    @Body({ schema: collectBody }) { code, checkedRecalls }: CollectBody,
  ): Promise<Done> {
    await this.collectReservation.execute(member, reservationId, code, checkedRecalls)
    return { done: true }
  }

  /** The pharmacist does not hand it over (DR-17). */
  @Post('reservations/:reservationId/refuse')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async refuse(
    @ActingMember() member: Member,
    @Param('reservationId', ID) reservationId: string,
    @Body({ schema: refuseBody }) { code, reason }: RefuseBody,
  ): Promise<Done> {
    await this.refuseReservation.execute(member, reservationId, code, REFUSALS[reason])
    return { done: true }
  }

  /** The patient has come, and takes nothing. */
  @Post('reservations/:reservationId/leave')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async leave(
    @ActingMember() member: Member,
    @Param('reservationId', ID) reservationId: string,
    @Body({ schema: pickupBody }) body: PickupBody,
  ): Promise<Done> {
    await this.leaveReservation.execute(member, reservationId, body.code)
    return { done: true }
  }
}
