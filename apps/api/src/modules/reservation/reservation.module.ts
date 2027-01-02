import { Global, Module } from '@nestjs/common'

import { CatalogueModule } from '@/modules/catalogue/index.js'
import { DiscoveryModule } from '@/modules/discovery/index.js'
import { OpenReservations, PharmacyModule } from '@/modules/pharmacy/index.js'

import { CallOffReservationHandler } from './application/commands/call-off-reservation.handler.js'
import { CancelReservationHandler } from './application/commands/cancel-reservation.handler.js'
import { CollectReservationHandler } from './application/commands/collect-reservation.handler.js'
import { ConfirmReservationHandler } from './application/commands/confirm-reservation.handler.js'
import { Counter } from './application/commands/counter.js'
import { DeclineReservationHandler } from './application/commands/decline-reservation.handler.js'
import { EndOverdueReservationHandler } from './application/commands/end-overdue-reservation.handler.js'
import { FailedHold } from './application/commands/failed-hold.js'
import { LeaveReservationHandler } from './application/commands/leave-reservation.handler.js'
import { LookUpCodeHandler } from './application/commands/look-up-code.handler.js'
import { PickupAttempts } from './application/commands/pickup-attempts.js'
import { RefuseReservationHandler } from './application/commands/refuse-reservation.handler.js'
import { ReservationLock } from './application/commands/reservation-lock.js'
import { ReserveHandler } from './application/commands/reserve.handler.js'
import { SpreadRecallHandler } from './application/commands/spread-recall.handler.js'
import { PharmacyReservations } from './application/facades/pharmacy-reservations.js'
import { ReservationAlerts } from './application/facades/reservation-alerts.js'
import { ReservationNumbersReader } from './application/ports/reservation-numbers-reader.js'
import { ReservationReader } from './application/ports/reservation-reader.js'
import { ReservationRepository } from './application/ports/reservation.repository.js'
import { WrongCodes } from './application/ports/wrong-codes.js'
import { ReservationCounts } from './application/queries/reservation-counts.js'
import { ReservationViews } from './application/queries/reservation-views.js'
import { MemoryWrongCodes } from './infrastructure/adapters/memory-wrong-codes.js'
import { DrizzleReservationNumbers } from './infrastructure/repositories/drizzle-reservation-numbers.js'
import { DrizzleReservationReader } from './infrastructure/repositories/drizzle-reservation-reader.js'
import { DrizzleReservationRepository } from './infrastructure/repositories/drizzle-reservation.repository.js'
import { PatientReservationController } from './interface/controllers/patient-reservation.controller.js'
import { PharmacyReservationController } from './interface/controllers/pharmacy-reservation.controller.js'
import { ReservationNumbersController } from './interface/controllers/reservation-numbers.controller.js'
import { RecallNews } from './interface/jobs/recall-news.js'
import { ReservationClock } from './interface/jobs/reservation-clock.js'

/**
 * Global only because the pharmacy module needs `OpenReservations` and must not import this module:
 * the dependency goes the other way (SAD §7.2).
 */
@Global()
@Module({
  imports: [CatalogueModule, DiscoveryModule, PharmacyModule],
  controllers: [
    PatientReservationController,
    PharmacyReservationController,
    ReservationNumbersController,
  ],
  providers: [
    ReserveHandler,
    CancelReservationHandler,
    ConfirmReservationHandler,
    DeclineReservationHandler,
    CallOffReservationHandler,
    CollectReservationHandler,
    RefuseReservationHandler,
    LeaveReservationHandler,
    Counter,
    LookUpCodeHandler,
    PickupAttempts,
    EndOverdueReservationHandler,
    FailedHold,
    ReservationClock,
    SpreadRecallHandler,
    RecallNews,
    ReservationLock,
    PharmacyReservations,
    ReservationAlerts,
    ReservationCounts,
    ReservationViews,
    { provide: ReservationRepository, useClass: DrizzleReservationRepository },
    { provide: ReservationReader, useClass: DrizzleReservationReader },
    { provide: ReservationNumbersReader, useClass: DrizzleReservationNumbers },
    { provide: WrongCodes, useClass: MemoryWrongCodes },
    { provide: OpenReservations, useExisting: PharmacyReservations },
  ],
  exports: [OpenReservations, ReservationAlerts, WrongCodes],
})
export class ReservationModule {}
