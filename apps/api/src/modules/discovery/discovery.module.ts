import { Module } from '@nestjs/common'

import { CatalogueModule } from '@/modules/catalogue/index.js'
import { PharmacyModule } from '@/modules/pharmacy/index.js'

import { RequestClock } from './application/request-clock.js'
import { RequestViews } from './application/request-views.js'
import { RequestRepository } from './application/request.repository.js'
import { RequestService } from './application/request.service.js'
import { DrizzleRequestRepository } from './infrastructure/drizzle-request.repository.js'
import { PatientRequestController } from './interface/patient-request.controller.js'
import { PharmacyBoardController } from './interface/pharmacy-board.controller.js'

@Module({
  imports: [CatalogueModule, PharmacyModule],
  controllers: [PatientRequestController, PharmacyBoardController],
  providers: [
    RequestService,
    RequestViews,
    RequestClock,
    { provide: RequestRepository, useClass: DrizzleRequestRepository },
  ],
  exports: [RequestService],
})
export class DiscoveryModule {}
