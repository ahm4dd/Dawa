import { medicineSearch } from '@dawa/contracts'
import { Controller, Get, Query } from '@nestjs/common'

import { Allow } from '@/app/access/allow.js'
import { checked } from '@/app/http/input.js'
import { CatalogueService } from '@/modules/catalogue/application/catalogue.service.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { FoundMedicines, MedicineSearch } from '@dawa/contracts'

@Controller('v1/medicines')
export class CatalogueController {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly parameters: Parameters,
  ) {}

  @Get()
  @Allow('medicines.search')
  async search(
    @Query(checked(medicineSearch)) { text, form }: MedicineSearch,
  ): Promise<FoundMedicines> {
    const { total, medicines } = await this.catalogue.search(text, form)
    const { packs: mostPacks } = await this.parameters.current()
    return {
      total,
      mostPacks,
      medicines: medicines.map(({ spellings: _, ...medicine }) => medicine),
    }
  }
}
