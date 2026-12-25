import { Controller, Get } from '@nestjs/common'

import { CatalogueRepository } from '@/modules/catalogue/application/catalogue.repository.js'

import type { Medicine } from '@dawa/contracts'

@Controller('v1/medicines')
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueRepository) {}

  @Get()
  async list(): Promise<Medicine[]> {
    return this.catalogue.list()
  }
}
