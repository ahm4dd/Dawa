import { Controller, Get } from '@nestjs/common'

import { CatalogueRepository } from '@/modules/catalogue/application/catalogue.repository.js'

import type { ListedMedicine } from '@dawa/contracts'

@Controller('v1/medicines')
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueRepository) {}

  @Get()
  async list(): Promise<ListedMedicine[]> {
    const medicines = await this.catalogue.list()
    return medicines.map(({ searchCkb, searchAr, ...medicine }) => ({
      ...medicine,
      spellings: { ckb: [...searchCkb], ar: [...searchAr] },
    }))
  }
}
