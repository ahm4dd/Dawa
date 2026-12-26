import { medicineSearch } from '@dawa/contracts'
import { Controller, Get, Query } from '@nestjs/common'

import { Allow } from '@/app/access/allow.js'
import { checked } from '@/app/http/input.js'
import { CatalogueService } from '@/modules/catalogue/application/catalogue.service.js'

import type { FoundMedicines, MedicineSearch } from '@dawa/contracts'

@Controller('v1/medicines')
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  @Allow('medicines.search')
  async search(
    @Query(checked(medicineSearch)) { text, form }: MedicineSearch,
  ): Promise<FoundMedicines> {
    const { total, medicines } = await this.catalogue.search(text, form)
    return {
      total,
      medicines: medicines.map(({ spellings: _, ...medicine }) => medicine),
    }
  }
}
