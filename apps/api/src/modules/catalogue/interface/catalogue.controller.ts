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
    const { packs: mostPacks, lines: mostLines } = await this.parameters.current()
    return {
      ...result,
      mostPacks,
      mostLines,
      medicines: [...medicines],
    }
  }

  @Get(':id')
  @Allow('medicines.search')
  async details(@IdParam('id') id: string): Promise<MedicineDetails> {
    const { title, otherNames, lines } = await this.catalogue.details(id)
    const known = otherNames.filter(({ language }) => language !== 'en')
    const namesOf = (kind: 'spelling' | 'ingredient'): string[] => [
      ...new Set(known.filter((other) => other.kind === kind).map(({ name }) => name)),
    ]
    const names = namesOf('spelling')
    return {
      title,
      names,
      ingredientNames: namesOf('ingredient').filter((name) => !names.includes(name)),
      areNamesChecked: known.every(({ kind, checked: isChecked }) => kind === 'brand' || isChecked),
      lines: [...lines],
    }
  }
}
