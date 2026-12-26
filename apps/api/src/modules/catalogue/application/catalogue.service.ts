import { Injectable } from '@nestjs/common'

import { rank, wordsOf } from '@/modules/catalogue/domain/search.js'

import { CatalogueRepository } from './catalogue.repository.js'

import type { CatalogueMedicine, Form, MedicineCard } from './catalogue.repository.js'

/** More than anybody reads on a phone. */
const MOST_SHOWN = 50

@Injectable()
export class CatalogueService {
  constructor(private readonly catalogue: CatalogueRepository) {}

  /** The best matches, and how many there are (FR-CAT-010, 011). */
  async search(
    text: string,
    form?: Form,
  ): Promise<{ readonly total: number; readonly medicines: CatalogueMedicine[] }> {
    const found = rank(await this.catalogue.find(wordsOf(text), form), text)
    return { total: found.length, medicines: found.slice(0, MOST_SHOWN) }
  }

  /** For the modules that store only the ID of a medicine. */
  async cards(medicineIds: readonly string[]): Promise<ReadonlyMap<string, MedicineCard>> {
    return this.catalogue.cards(medicineIds)
  }

  async isOffered(medicineId: string): Promise<boolean> {
    return this.catalogue.isOffered(medicineId)
  }
}
