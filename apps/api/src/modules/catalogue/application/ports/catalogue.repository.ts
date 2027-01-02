import type { Searchable } from '@/modules/catalogue/domain/policies/search.js'

export type Form =
  | 'tablet'
  | 'capsule'
  | 'syrup'
  | 'sachet'
  | 'drops'
  | 'inhaler'
  | 'injection'
  | 'cream'
  | 'suppository'
  | 'other'

/** An authority has recalled it. Without brand and batch: all packs (FR-ADM-042). */
export interface RecallNotice {
  readonly id: string
  readonly brand: string | null
  readonly batch: string | null
  readonly authority: string
  readonly reference: string
  /** `YYYY-MM-DD`, the day in Asia/Baghdad. */
  readonly issuedOn: string
}

/** What everybody may see of a medicine that is already in a request. */
export interface MedicineCard {
  readonly id: string
  readonly name: string
  readonly strength: string
  readonly form: Form
  /** Empty if the source does not say. */
  readonly officialForm: string
  readonly route: string
  /** Those in force. Missing if there are none. */
  readonly recalls?: RecallNotice[]
}

export interface CatalogueMedicine extends Searchable {
  readonly id: string
  readonly form: Form
  readonly route: string
}

/** A name that is not in the official list. */
export interface OtherName {
  readonly medicineId: string
  /** `ingredient` names only one part of a mixture. */
  readonly kind: 'spelling' | 'ingredient' | 'brand'
  readonly language: 'en' | 'ckb' | 'ar'
  readonly name: string
  /** Whether a pharmacist has confirmed it. */
  readonly checked: boolean
}

export abstract class CatalogueRepository {
  /** The names of all controlled medicines, simplified as in the search. */
  abstract controlledNames(): Promise<string[]>
  /** Whether the text contains such a name. The same rule that the database keeps (INV-09). */
  abstract namesControlled(text: string): Promise<boolean>
  /** Which of these simplified words stand in a name of a medicine that everybody can ask for. */
  abstract harmlessWords(words: readonly string[]): Promise<ReadonlySet<string>>
  /**
   * Medicines that may fit, in the order of their names. May contain too many, so the caller ranks
   * them. Names with a mistake only when asked: slower. `among`: those on offer if it does not say
   * otherwise. Only `all` has controlled ones (INV-09).
   */
  abstract find(
    words: readonly string[],
    options: {
      readonly form?: Form
      readonly isSimilarEnough: boolean
      readonly among?: 'offered' | 'recalled' | 'all'
    },
  ): Promise<CatalogueMedicine[]>
  /** All lines of the medicine to which this one belongs. Empty if nobody can ask for this one. */
  abstract family(medicineId: string): Promise<CatalogueMedicine[]>
  /** In the order of the alphabet. */
  abstract otherNames(medicineIds: readonly string[]): Promise<OtherName[]>
  /** What is in force for these medicines, the newest first. Nothing for the others. */
  abstract recallsOf(medicineIds: readonly string[]): Promise<ReadonlyMap<string, RecallNotice[]>>
  /** Also medicines that nobody can ask for any more: old requests still name them. */
  abstract cards(medicineIds: readonly string[]): Promise<ReadonlyMap<string, MedicineCard>>
  /**
   * Which of these are on offer. None of those can be blocked before the transaction ends. Comes
   * before every other lock (SAD §10.5).
   */
  abstract lockOffered(medicineIds: readonly string[]): Promise<ReadonlySet<string>>
}
