import { Module } from '@nestjs/common'

import { CatalogueModule } from '@/modules/catalogue/index.js'
import { PharmacyModule } from '@/modules/pharmacy/index.js'

import { RequestRepository } from './application/ports/request.repository.js'
import { RequestViews } from './application/queries/request-views.js'
import { RequestService } from './application/request.service.js'
import { DrizzleRequestRepository } from './infrastructure/repositories/drizzle-request.repository.js'
import { PatientRequestController } from './interface/controllers/patient-request.controller.js'
import { PharmacyBoardController } from './interface/controllers/pharmacy-board.controller.js'
import { RequestClock } from './interface/jobs/request-clock.js'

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
