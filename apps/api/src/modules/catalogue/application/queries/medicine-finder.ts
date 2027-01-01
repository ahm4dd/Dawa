import { Injectable } from '@nestjs/common'

import { CatalogueRepository } from '@/modules/catalogue/application/ports/catalogue.repository.js'
import { controlledIn, rank, wordsOf } from '@/modules/catalogue/domain/policies/search.js'

export interface NamedMedicines {
  readonly ids: readonly string[]
  /** Nothing has this name, so these are only written in a similar way. */
  readonly areSimilar: boolean
}

/**
 * Which medicines a text names, for lists of what was asked for before (FR-RSP-015). Unlike the
 * search for patients, it also knows those that nobody can ask for any more.
 */
@Injectable()
export class MedicineFinder {
  constructor(private readonly catalogue: CatalogueRepository) {}

  async named(text: string): Promise<NamedMedicines> {
    const words = wordsOf(text)
    if (words.length === 0) return { ids: [], areSimilar: false }
    // As in the search for patients: "zanax" is not zanamivir.
    const mustBegin = controlledIn(await this.catalogue.controlledNames(), text) !== undefined
    for (const isSimilarEnough of [false, true]) {
      const found = await this.catalogue.find(words, { isSimilarEnough, withBlocked: true })
      const { medicines, areSimilar } = rank(found, text, { mustBegin })
      // The first look finds only some of the similar names.
      if (medicines.length === 0 || (areSimilar && !isSimilarEnough)) continue
      return { ids: medicines.map(({ id }) => id), areSimilar }
    }
    return { ids: [], areSimilar: false }
  }
}
