export interface CatalogueMedicine {
  readonly id: string
  readonly name: string
  readonly strength: string
  readonly form: 'tablet' | 'capsule' | 'inhaler' | 'pen' | 'sachet' | 'syrup'
  /** How people write it, for searching. */
  readonly searchCkb: readonly string[]
  readonly searchAr: readonly string[]
}

export abstract class CatalogueRepository {
  abstract list(): Promise<CatalogueMedicine[]>
}
