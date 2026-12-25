import { Module } from '@nestjs/common'

import { CatalogueRepository } from './application/catalogue.repository.js'
import { DrizzleCatalogueRepository } from './infrastructure/drizzle-catalogue.repository.js'
import { CatalogueController } from './interface/catalogue.controller.js'

@Module({
  controllers: [CatalogueController],
  providers: [{ provide: CatalogueRepository, useClass: DrizzleCatalogueRepository }],
  exports: [CatalogueRepository],
})
export class CatalogueModule {}
