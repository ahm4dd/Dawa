import { Module } from '@nestjs/common'

import { DiscoveryModule } from '@/modules/discovery/index.js'

import { ReservationRepository } from './application/reservation.repository.js'
import { ReservationService } from './application/reservation.service.js'
import { DrizzleReservationRepository } from './infrastructure/drizzle-reservation.repository.js'
import { PatientReservationController } from './interface/patient-reservation.controller.js'
import { PharmacyReservationController } from './interface/pharmacy-reservation.controller.js'

@Module({
  imports: [DiscoveryModule],
  controllers: [PatientReservationController, PharmacyReservationController],
  providers: [
    ReservationService,
    { provide: ReservationRepository, useClass: DrizzleReservationRepository },
  ],
})
export class ReservationModule {}
