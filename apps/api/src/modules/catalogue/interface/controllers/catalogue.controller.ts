import { foundMedicines, medicineDetails, medicineSearch, recalledMedicines } from '@dawa/contracts'
import { Controller, Get, Param, Query } from '@nestjs/common'

import { Allow } from '@/app/access/allow.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { RecalledMedicines } from '@/modules/catalogue/application/queries/recalled-medicines.js'
import { CatalogueService } from '@/modules/catalogue/application/services/catalogue.service.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { FoundMedicines, Medicine, MedicineDetails, MedicineSearch } from '@dawa/contracts'

@Controller('v1/medicines')
export class CatalogueController {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly recalls: RecalledMedicines,
    private readonly parameters: Parameters,
  ) {}

  @Get()
  @Answers(foundMedicines)
  @Allow('medicines.search')
  async search(
    @Query({ schema: medicineSearch }) { text, form }: MedicineSearch,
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

  /** Nobody finds these in the search. A recall is a public notice. */
  @Get('recalled')
  @Answers(recalledMedicines)
  @Allow('medicines.search')
  async recalled(): Promise<Medicine[]> {
    return [...(await this.recalls.list())]
  }

  @Get(':id')
  @Answers(medicineDetails)
  @Allow('medicines.search')
  async details(@Param('id', ID) id: string): Promise<MedicineDetails> {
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
