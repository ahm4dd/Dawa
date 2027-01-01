import { Module } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'

import { CatalogueRepository } from './application/ports/catalogue.repository.js'
import { ListChoice } from './application/ports/list-choice.js'
import { OfficialList } from './application/ports/official-list.js'
import { MedicineFinder } from './application/queries/medicine-finder.js'
import { TypedNames } from './application/queries/typed-names.js'
import { CatalogueService } from './application/services/catalogue.service.js'
import { ListImport } from './application/services/list-import.js'
import { DrizzleCatalogueRepository } from './infrastructure/repositories/drizzle-catalogue.repository.js'
import { DrizzleOfficialList } from './infrastructure/repositories/drizzle-official-list.js'
import { CatalogueController } from './interface/controllers/catalogue.controller.js'

@Module({
  controllers: [CatalogueController],
  providers: [
    CatalogueService,
    ListImport,
    MedicineFinder,
    TypedNames,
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
