import type { Searchable } from '@/modules/catalogue/domain/search.js'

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

/** What everybody may see of a medicine that is already in a request. */
export interface MedicineCard {
  readonly id: string
  readonly name: string
  readonly strength: string
  readonly form: Form
  /** Empty if the source does not say. */
  readonly officialForm: string
  readonly route: string
}

export interface CatalogueMedicine extends Searchable {
  readonly id: string
  readonly form: Form
  readonly route: string
}

export interface CataloguePage {
  readonly total: number
  readonly medicines: readonly MedicineCard[]
}

export abstract class CatalogueRepository {
  /** Whether what was typed is or begins with the name of a controlled medicine. */
  abstract isControlled(text: string): Promise<boolean>
  /** The first medicines in the order of their names, for a list before anything is typed. */
  abstract beginning(most: number, form?: Form): Promise<CataloguePage>
  /**
   * Medicines that may fit, in the order of their names. Never a controlled one (INV-09). May
   * contain too many, so the caller ranks them. Names with a mistake only when asked: slower.
   */
  abstract find(
    words: readonly string[],
    options: { readonly form?: Form; readonly isSimilarEnough: boolean },
  ): Promise<CatalogueMedicine[]>
  /** Also medicines that nobody can ask for any more: old requests still name them. */
  abstract cards(medicineIds: readonly string[]): Promise<ReadonlyMap<string, MedicineCard>>
  /** Whether patients may ask for it. */
  abstract isOffered(medicineId: string): Promise<boolean>
}
