import { Module } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'

import { AllowNameHandler } from './application/commands/allow-name.handler.js'
import { BlockNameHandler } from './application/commands/block-name.handler.js'
import { BlockedNameRepository } from './application/ports/blocked-name.repository.js'
import { CatalogueRepository } from './application/ports/catalogue.repository.js'
import { ListChoice } from './application/ports/list-choice.js'
import { OfficialList } from './application/ports/official-list.js'
import { MedicineFinder } from './application/queries/medicine-finder.js'
import { TypedNames } from './application/queries/typed-names.js'
import { CatalogueService } from './application/services/catalogue.service.js'
import { ListImport } from './application/services/list-import.js'
import { DrizzleBlockedNames } from './infrastructure/repositories/drizzle-blocked-names.js'
import { DrizzleCatalogueRepository } from './infrastructure/repositories/drizzle-catalogue.repository.js'
import { DrizzleOfficialList } from './infrastructure/repositories/drizzle-official-list.js'
import { BlockedNameController } from './interface/controllers/blocked-name.controller.js'
import { CatalogueController } from './interface/controllers/catalogue.controller.js'

@Module({
  controllers: [CatalogueController, BlockedNameController],
  providers: [
    BlockNameHandler,
    AllowNameHandler,
    CatalogueService,
    ListImport,
    MedicineFinder,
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
  ],
  exports: [CatalogueService, MedicineFinder, TypedNames],
})
export class CatalogueModule {}
