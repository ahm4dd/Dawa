import { Module } from '@nestjs/common'

import { CatalogueRepository } from './application/catalogue.repository.js'
import { CatalogueService } from './application/catalogue.service.js'
import { ListImport } from './application/list-import.js'
import { OfficialList } from './application/official-list.js'
import { DrizzleCatalogueRepository } from './infrastructure/drizzle-catalogue.repository.js'
import { DrizzleOfficialList } from './infrastructure/drizzle-official-list.js'
import { CatalogueController } from './interface/catalogue.controller.js'

@Module({
  controllers: [CatalogueController],
  providers: [
    CatalogueService,
    ListImport,
    { provide: CatalogueRepository, useClass: DrizzleCatalogueRepository },
    { provide: OfficialList, useClass: DrizzleOfficialList },
  ],
  exports: [CatalogueService],
})
export class CatalogueModule {}
