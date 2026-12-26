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

export abstract class CatalogueRepository {
  /**
   * Medicines that may fit, in the order of their names; those with Kurdish and Arabic spellings
   * first. Never a controlled one (INV-09). May contain too many, so the caller ranks them.
   */
  abstract find(words: readonly string[], form?: Form): Promise<CatalogueMedicine[]>
  /** Also medicines that nobody can ask for any more: old requests still name them. */
  abstract cards(medicineIds: readonly string[]): Promise<ReadonlyMap<string, MedicineCard>>
  /** Whether patients may ask for it. */
  abstract isOffered(medicineId: string): Promise<boolean>
}
