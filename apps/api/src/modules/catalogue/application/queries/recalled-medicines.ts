import { Injectable } from '@nestjs/common'

import { CatalogueRepository } from '@/modules/catalogue/application/ports/catalogue.repository.js'
import { known } from '@/shared-kernel/known.js'

import type { MedicineCard } from '@/modules/catalogue/application/ports/catalogue.repository.js'

/**
 * The medicines of which all packs are recalled now, in the order of their names. The search does not
 * find them, and a pharmacist who reads a typed name has to know of them (FR-ADM-042).
 */
@Injectable()
export class RecalledMedicines {
  constructor(private readonly catalogue: CatalogueRepository) {}

  async list(): Promise<MedicineCard[]> {
    const found = await this.catalogue.find([], { isSimilarEnough: false, among: 'recalled' })
    const cards = await this.catalogue.cards(found.map(({ id }) => id))
    return found.map(({ id }) => known(cards, id))
  }
}
