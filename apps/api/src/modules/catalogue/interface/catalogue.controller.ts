import { medicineSearch } from '@dawa/contracts'
import { Controller, Get, Query } from '@nestjs/common'

import { Allow } from '@/app/access/allow.js'
import { checked, IdParam } from '@/app/http/input.js'
import { CatalogueService } from '@/modules/catalogue/application/catalogue.service.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { FoundMedicines, MedicineDetails, MedicineSearch } from '@dawa/contracts'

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
    const { medicines, ...result } = await this.catalogue.search(text, form)
    const { packs: mostPacks } = await this.parameters.current()
    return {
      ...result,
      mostPacks,
      medicines: [...medicines],
    }
  }

  @Get(':id')
  @Allow('medicines.search')
  async details(@IdParam('id') id: string): Promise<MedicineDetails> {
    const { title, otherNames, lines } = await this.catalogue.details(id)
    const spellings = (language: 'ar' | 'ckb'): string[] => [
      ...new Set(
        otherNames
          .filter((other) => other.kind === 'spelling' && other.language === language)
          .map((other) => other.name),
      ),
    ]
    return {
      title,
      arabic: spellings('ar'),
      kurdish: spellings('ckb'),
      areNamesChecked: otherNames.every(({ checked: isChecked }) => isChecked),
      lines: [...lines],
    }
  }
}
