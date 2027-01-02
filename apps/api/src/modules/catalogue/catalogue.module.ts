import { Module } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'

import { AllowNameHandler } from './application/commands/allow-name.handler.js'
import { BlockNameHandler } from './application/commands/block-name.handler.js'
import { EndRecallHandler } from './application/commands/end-recall.handler.js'
import { RecordRecallHandler } from './application/commands/record-recall.handler.js'
import { Recalls } from './application/facades/recalls.js'
import { BlockedNameRepository } from './application/ports/blocked-name.repository.js'
import { CatalogueRepository } from './application/ports/catalogue.repository.js'
import { ListChoice } from './application/ports/list-choice.js'
import { OfficialList } from './application/ports/official-list.js'
import { RecallRepository } from './application/ports/recall.repository.js'
import { MedicineFinder } from './application/queries/medicine-finder.js'
import { RecalledMedicines } from './application/queries/recalled-medicines.js'
import { TypedNames } from './application/queries/typed-names.js'
import { CatalogueService } from './application/services/catalogue.service.js'
import { ListImport } from './application/services/list-import.js'
import { DrizzleBlockedNames } from './infrastructure/repositories/drizzle-blocked-names.js'
import { DrizzleCatalogueRepository } from './infrastructure/repositories/drizzle-catalogue.repository.js'
import { DrizzleOfficialList } from './infrastructure/repositories/drizzle-official-list.js'
import { DrizzleRecalls } from './infrastructure/repositories/drizzle-recalls.js'
import { BlockedNameController } from './interface/controllers/blocked-name.controller.js'
import { CatalogueController } from './interface/controllers/catalogue.controller.js'
import { RecallController } from './interface/controllers/recall.controller.js'

@Module({
  controllers: [CatalogueController, BlockedNameController, RecallController],
  providers: [
    BlockNameHandler,
    AllowNameHandler,
    RecordRecallHandler,
    EndRecallHandler,
    Recalls,
    CatalogueService,
    ListImport,
    MedicineFinder,
    RecalledMedicines,
    TypedNames,
    { provide: BlockedNameRepository, useClass: DrizzleBlockedNames },
    { provide: CatalogueRepository, useClass: DrizzleCatalogueRepository },
    {
      provide: ListChoice,
      inject: [Settings],
      useFactory: ({ samplePharmacies }: Settings): ListChoice => ({
        withUncheckedNames: samplePharmacies,
      }),
    },
    { provide: OfficialList, useClass: DrizzleOfficialList },
    { provide: RecallRepository, useClass: DrizzleRecalls },
  ],
  exports: [CatalogueService, MedicineFinder, Recalls, TypedNames],
})
export class CatalogueModule {}
