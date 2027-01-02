import {
  collectedRecalls,
  created,
  done,
  historyPart,
  patientEndedReservationList,
  patientPharmacyList,
  patientReservationList,
  reserveBody,
} from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common'

import { Allow, PatientId } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { toPharmacyDetails } from '@/modules/pharmacy/index.js'
import { CancelReservationHandler } from '@/modules/reservation/application/commands/cancel-reservation.handler.js'
import { ReserveHandler } from '@/modules/reservation/application/commands/reserve.handler.js'
import { ReservationViews } from '@/modules/reservation/application/queries/reservation-views.js'
import { ENDINGS_FOR_PATIENT } from '@/modules/reservation/interface/mappers/ended-states.js'
import { toPatientPharmacy } from '@/modules/reservation/interface/mappers/patient-pharmacy.js'

import type {
  CollectedRecall,
  Created,
  Done,
  HistoryPart,
  PatientEndedReservation,
  PatientPharmacy,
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
    private readonly reserveMedicines: ReserveHandler,
    private readonly cancelReservation: CancelReservationHandler,
    private readonly views: ReservationViews,
  ) {}

  @Post()
  @Answers(created)
  @Once()
  async reserve(
    @PatientId() patientId: string,
    @Body({ schema: reserveBody }) body: ReserveBody,
  ): Promise<Created> {
    const { requestId, pharmacyId, lineIds, accepted } = body
    return {
      id: await this.reserveMedicines.execute(patientId, requestId, pharmacyId, lineIds, accepted),
    }
  }

  @Get()
  @Answers(patientReservationList)
  async list(
    @PatientId() patientId: string,
    @Query({ schema: historyPart }) { before }: HistoryPart,
  ): Promise<PatientReservation[]> {
    const views = await this.views.listForPatient(patientId, before)
    return views.map((view) => ({
      id: view.id,
      requestId: view.requestId,
      lineIds: [...view.lineIds],
      medicines: [...view.medicines],
      pharmacy: toPharmacyDetails(view.pharmacy),
      state: STATES[view.state],
      pickupCode: view.state === 'CONFIRMED' ? view.pickupCode : null,
      reservedAt: view.reservedAt.toISOString(),
      endsAt: view.endsAt?.toISOString() ?? null,
      remindAt: view.remindAt?.toISOString() ?? null,
      setAsideAt: view.setAsideAt?.toISOString() ?? null,
      collectedAt: view.collectedAt?.toISOString() ?? null,
    }))
  }

  @Get('ended')
  @Answers(patientEndedReservationList)
  async listEnded(
    @PatientId() patientId: string,
    @Query({ schema: historyPart }) { before }: HistoryPart,
  ): Promise<PatientEndedReservation[]> {
    const views = await this.views.listEndedForPatient(patientId, before)
    return views.map((view) => ({
      id: view.id,
      requestId: view.requestId,
      lineIds: [...view.lineIds],
      pharmacy: view.pharmacy,
      state: ENDINGS_FOR_PATIENT[view.ending],
      reservedAt: view.reservedAt.toISOString(),
      setAsideAt: view.setAsideAt?.toISOString() ?? null,
      endedAt: view.endedAt.toISOString(),
    }))
  }

  /** What the patient has at home, and was recalled since (FR-ADM-044). */
  @Get('recalled')
  @Answers(collectedRecalls)
  async listCollectedRecalls(@PatientId() patientId: string): Promise<CollectedRecall[]> {
    const views = await this.views.listCollectedRecalls(patientId)
    return views.map(({ collectedAt, ...view }) => ({
      ...view,
      collectedAt: collectedAt.toISOString(),
    }))
  }

  @Get('pharmacies')
  @Answers(patientPharmacyList)
  async listPharmacies(@PatientId() patientId: string): Promise<PatientPharmacy[]> {
    const pharmacies = await this.views.listPharmacies(patientId)
    return pharmacies.map((pharmacy) => toPatientPharmacy(pharmacy))
  }

  @Post(':reservationId/cancel')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async cancel(
    @PatientId() patientId: string,
    @Param('reservationId', ID) reservationId: string,
  ): Promise<Done> {
    await this.cancelReservation.execute(patientId, reservationId)
    return { done: true }
  }
}
