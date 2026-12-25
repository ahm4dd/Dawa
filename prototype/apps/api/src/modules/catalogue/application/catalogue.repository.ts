export interface CatalogueMedicine {
  readonly id: string
  readonly name: string
  readonly strength: string
  readonly form: 'tablet' | 'capsule' | 'inhaler' | 'pen' | 'sachet' | 'syrup'
}

export abstract class CatalogueRepository {
  abstract list(): Promise<CatalogueMedicine[]>
}
