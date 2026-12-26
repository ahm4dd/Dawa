import { Global, Module } from '@nestjs/common'

import { CatalogueModule } from '@/modules/catalogue/index.js'
import { DiscoveryModule } from '@/modules/discovery/index.js'
import { OpenReservations, PharmacyModule } from '@/modules/pharmacy/index.js'

import { ReservationViews } from './application/reservation-views.js'
import { ReservationRepository } from './application/reservation.repository.js'
import { ReservationService } from './application/reservation.service.js'
import { DrizzleReservationRepository } from './infrastructure/drizzle-reservation.repository.js'
import { PatientReservationController } from './interface/patient-reservation.controller.js'
import { PharmacyReservationController } from './interface/pharmacy-reservation.controller.js'

/**
 * Global only because the pharmacy module needs `OpenReservations` and must not import this module:
 * the dependency goes the other way (SAD §7.2).
 */
@Global()
@Module({
  imports: [CatalogueModule, DiscoveryModule, PharmacyModule],
  controllers: [PatientReservationController, PharmacyReservationController],
  providers: [
    ReservationService,
    ReservationViews,
    { provide: ReservationRepository, useClass: DrizzleReservationRepository },
    { provide: OpenReservations, useExisting: ReservationService },
  ],
  exports: [OpenReservations],
})
export class ReservationModule {}
