import { Database, product } from '@dawa/database'
import { Injectable } from '@nestjs/common'
import { asc } from 'drizzle-orm'

import type {
  CatalogueMedicine,
  CatalogueRepository,
} from '@/modules/catalogue/application/catalogue.repository.js'

@Injectable()
export class DrizzleCatalogueRepository implements CatalogueRepository {
  constructor(private readonly database: Database) {}

  async list(): Promise<CatalogueMedicine[]> {
    const { id, name, strength, form, searchCkb, searchAr } = product
    return this.database.current
      .select({ id, name, strength, form, searchCkb, searchAr })
      .from(product)
      .orderBy(asc(product.position))
  }
}
