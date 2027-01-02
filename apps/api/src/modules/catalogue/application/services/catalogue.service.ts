import { Injectable } from '@nestjs/common'

import { CatalogueRepository } from '@/modules/catalogue/application/ports/catalogue.repository.js'
import { firstAmount } from '@/modules/catalogue/domain/policies/amount.js'
import { isForChildren } from '@/modules/catalogue/domain/policies/brand.js'
import { controlledIn, rank, rowsOf, wordsOf } from '@/modules/catalogue/domain/policies/search.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type {
  Form,
  MedicineCard,
  OtherName,
} from '@/modules/catalogue/application/ports/catalogue.repository.js'
import type { FoundBy } from '@/modules/catalogue/domain/policies/search.js'

/** More than anybody reads on a phone. */
const MOST_SHOWN = 50

/** One medicine and one brand, in the strength and form that fits best. */
export interface FoundMedicine extends MedicineCard, FoundBy {
  readonly title: string
  readonly forms: Form[]
  /** How many strengths and forms fit. */
  readonly lines: number
}

/** Everything the list knows about one medicine. */
export interface MedicineDetails {
  readonly title: string
  readonly otherNames: readonly OtherName[]
  readonly lines: readonly (MedicineCard & { readonly brands: string[] })[]
}

export interface SearchResult {
  /** How many rows fit. */
  readonly total: number
  readonly medicines: readonly FoundMedicine[]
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
    if (words.length === 0) return answer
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
      const found = rowsOf(medicines)
      return {
        ...answer,
        total: found.length,
        medicines: found
          .slice(0, MOST_SHOWN)
          .map(
            ({
              best: { spellings: _, ingredients: __, brands: ___, family: ____, ...medicine },
              lines,
            }) => ({
              ...medicine,
              forms: [...new Set(lines.map((line) => line.form))],
              lines: lines.length,
            }),
          ),
        areSimilar,
      }
    }
    return answer
  }

  /** The page of a medicine: all its strengths and forms (FR-CAT-012). */
  async details(medicineId: string): Promise<MedicineDetails> {
    const lines = await this.catalogue.family(medicineId)
    const [first] = lines
    // The same answer for one that does not exist and one that nobody can ask for (INV-09).
    if (!first) throw new DomainError('not-found', 'No such medicine')
    const ids = lines.map(({ id }) => id)
    const recalled = await this.catalogue.recallsOf(ids)
    return {
      title: first.title,
      otherNames: await this.catalogue.otherNames(ids),
      lines: lines
        .toSorted((a, b) => firstAmount(a.strength) - firstAmount(b.strength))
        .map(({ spellings: _, ingredients: __, family: ___, title: ____, brands, ...line }) => ({
          ...line,
          ...(recalled.has(line.id) && { recalls: recalled.get(line.id) }),
          brands: brands.filter((brand) => !isForChildren(brand)),
        })),
    }
  }

  /** For the modules that store only the ID of a medicine. */
  async cards(medicineIds: readonly string[]): Promise<ReadonlyMap<string, MedicineCard>> {
    return this.catalogue.cards(medicineIds)
  }

  /**
   * Whether all of these are on offer. If so, that cannot change before the transaction ends. The
   * others are locked with them, in one order, but do not count in the answer.
   */
  async lockOffered(
    medicineIds: readonly string[],
    others: readonly string[] = [],
  ): Promise<boolean> {
    const locked = await this.catalogue.lockOffered([...new Set([...medicineIds, ...others])])
    // PostgreSQL writes an ID in small letters, however it came.
    return medicineIds.every((id) => locked.has(id.toLowerCase()))
  }
}
