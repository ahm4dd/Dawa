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
  /** Whether patients may ask for it. */
  abstract isOffered(medicineId: string): Promise<boolean>
}
