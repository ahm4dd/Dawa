import { Module } from '@nestjs/common'

import { CatalogueModule } from '@/modules/catalogue/index.js'
import { PharmacyModule } from '@/modules/pharmacy/index.js'

import { ChangeResponseHandler } from './application/commands/change-response.handler.js'
import { CheckTypedNameHandler } from './application/commands/check-typed-name.handler.js'
import { CloseRequestHandler } from './application/commands/close-request.handler.js'
import { EndOverdueRequestsHandler } from './application/commands/end-overdue-requests.handler.js'
import { ForgetTypedNamesHandler } from './application/commands/forget-typed-names.handler.js'
import { RespondToBroadcastHandler } from './application/commands/respond-to-broadcast.handler.js'
import { SubmitRequestHandler } from './application/commands/submit-request.handler.js'
import { RequestAlerts } from './application/facades/request-alerts.js'
import { RequestReservations } from './application/facades/request-reservations.js'
import { AnswerRepository } from './application/ports/answer.repository.js'
import { RequestNumbersReader } from './application/ports/request-numbers-reader.js'
import { RequestOverviewReader } from './application/ports/request-overview-reader.js'
import { RequestReader } from './application/ports/request-reader.js'
import { RequestRepository } from './application/ports/request.repository.js'
import { TypedNameReview } from './application/ports/typed-name-review.js'
import { RequestCounts } from './application/queries/request-counts.js'
import { RequestViews } from './application/queries/request-views.js'
import { DrizzleAnswerRepository } from './infrastructure/repositories/drizzle-answer.repository.js'
import { DrizzleRequestNumbers } from './infrastructure/repositories/drizzle-request-numbers.js'
import { DrizzleRequestOverview } from './infrastructure/repositories/drizzle-request-overview.js'
import { DrizzleRequestReader } from './infrastructure/repositories/drizzle-request-reader.js'
import { DrizzleRequestRepository } from './infrastructure/repositories/drizzle-request.repository.js'
import { DrizzleTypedNameReview } from './infrastructure/repositories/drizzle-typed-name-review.js'
import { PatientRequestController } from './interface/controllers/patient-request.controller.js'
import { PharmacyBoardController } from './interface/controllers/pharmacy-board.controller.js'
import { RequestNumbersController } from './interface/controllers/request-numbers.controller.js'
import { RequestOverviewController } from './interface/controllers/request-overview.controller.js'
import { TypedNameController } from './interface/controllers/typed-name.controller.js'
import { RequestClock } from './interface/jobs/request-clock.js'

@Module({
  imports: [CatalogueModule, PharmacyModule],
  controllers: [
    PatientRequestController,
    PharmacyBoardController,
    RequestNumbersController,
    RequestOverviewController,
    TypedNameController,
  ],
  providers: [
    SubmitRequestHandler,
    CheckTypedNameHandler,
    CloseRequestHandler,
    RespondToBroadcastHandler,
    ChangeResponseHandler,
    EndOverdueRequestsHandler,
    ForgetTypedNamesHandler,
    RequestAlerts,
    RequestReservations,
    RequestCounts,
    RequestViews,
    RequestClock,
    { provide: RequestRepository, useClass: DrizzleRequestRepository },
    { provide: AnswerRepository, useClass: DrizzleAnswerRepository },
    { provide: RequestReader, useClass: DrizzleRequestReader },
    { provide: TypedNameReview, useClass: DrizzleTypedNameReview },
    { provide: RequestOverviewReader, useClass: DrizzleRequestOverview },
    { provide: RequestNumbersReader, useClass: DrizzleRequestNumbers },
  ],
  exports: [RequestAlerts, RequestReservations],
})
export class DiscoveryModule {}
