import { Injectable } from '@nestjs/common'

import { controlledIn, rank, wordsOf } from '@/modules/catalogue/domain/search.js'

import { CatalogueRepository } from './catalogue.repository.js'

import type { Form, MedicineCard } from './catalogue.repository.js'

/** More than anybody reads on a phone. */
const MOST_SHOWN = 50

export interface SearchResult {
  readonly total: number
  /** With the brand by which it was found, if it was one. */
  readonly medicines: readonly (MedicineCard & { readonly brand?: string })[]
  /** Nothing fits exactly, so these are only written in a similar way. */
  readonly areSimilar: boolean
  /** The name of a controlled medicine was typed. Nobody can ask for one here (INV-09). */
  readonly isControlled: boolean
}

@Injectable()
export class CatalogueService {
  constructor(private readonly catalogue: CatalogueRepository) {}

  /** The best matches, and how many there are (FR-CAT-010, 011). */
  async search(text: string, form?: Form): Promise<SearchResult> {
    const words = wordsOf(text)
    const answer = { total: 0, medicines: [], areSimilar: false, isControlled: false }
    if (words.length === 0) {
      return { ...answer, ...(await this.catalogue.beginning(MOST_SHOWN, form)) }
    }
    // Before anything else: a similar name would lead to another medicine.
    const controlled = controlledIn(await this.catalogue.controlledNames(), text)
    if (controlled === 'named') return { ...answer, isControlled: true }
    for (const isSimilarEnough of [false, true]) {
      const { medicines, areSimilar } = rank(
        await this.catalogue.find(words, { isSimilarEnough, ...(form && { form }) }),
        text,
        // Who wrote "zanax" means Xanax, not zanamivir, and "valum" is not durvalumab.
        { mustBegin: controlled !== undefined },
      )
      if (medicines.length === 0) continue
      // The first look finds only some of the similar names.
      if (areSimilar && !isSimilarEnough) continue
      return {
        ...answer,
        total: medicines.length,
        medicines: medicines
          .slice(0, MOST_SHOWN)
          .map(({ spellings: _, brands: __, ...medicine }) => medicine),
        areSimilar,
      }
    }
    return answer
  }

  /** For the modules that store only the ID of a medicine. */
  async cards(medicineIds: readonly string[]): Promise<ReadonlyMap<string, MedicineCard>> {
    return this.catalogue.cards(medicineIds)
  }

  async isOffered(medicineId: string): Promise<boolean> {
    return this.catalogue.isOffered(medicineId)
  }
}
