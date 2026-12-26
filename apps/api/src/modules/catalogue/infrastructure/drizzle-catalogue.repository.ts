import { Database } from '@dawa/database'
import { product, productName } from '@dawa/database/catalogue'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'

import { LONG } from '@/modules/catalogue/domain/search.js'

import type {
  CatalogueMedicine,
  CatalogueRepository,
  Form,
  MedicineCard,
} from '@/modules/catalogue/application/catalogue.repository.js'
import type { SQL } from 'drizzle-orm'

/** Low enough for one mistake in a word of five letters. Whatever is too far off is ranked out. */
const LEAST_SIMILARITY = 0.3

/** INV-09: the triggers refuse what this would let through. */
const offered = and(eq(product.status, 'active'), eq(product.controlled, false))

// `${product}.name`, because Drizzle writes `product.name` as "name", which is that of `n` in here.
const spellings = sql<string[]>`ARRAY(
  SELECT n.name FROM ${productName} n WHERE n.product_id = ${product}.id AND n.name <> ${product}.name
)`

const card = {
  id: product.id,
  name: product.name,
  strength: product.strength,
  form: product.form,
  // Medicines from before the official list have none.
  officialForm: sql<string>`coalesce(${product.officialForm}, '')`,
  route: sql<string>`coalesce(${product.route}, '')`,
}

const contains = (word: string): SQL => {
  const pattern = `%${word.replaceAll(/[\\%_]/gu, String.raw`\$&`)}%`
  const similar =
    word.length < LONG
      ? sql`false`
      : sql`word_similarity(${word}, n.search_key) >= ${LEAST_SIMILARITY}`
  return sql`EXISTS (
    SELECT FROM ${productName} n
    WHERE n.product_id = ${product}.id AND (n.search_key LIKE ${pattern} OR ${similar}))`
}

@Injectable()
export class DrizzleCatalogueRepository implements CatalogueRepository {
  constructor(private readonly database: Database) {}

  async find(words: readonly string[], form?: Form): Promise<CatalogueMedicine[]> {
    return this.database.current
      .select({
        ...card,
        spellings,
      })
      .from(product)
      .where(and(offered, form && eq(product.form, form), ...words.map((word) => contains(word))))
      .orderBy(
        desc(sql`cardinality(${spellings}) > 0`),
        asc(product.name),
        asc(product.strength),
        asc(product.id),
      )
  }

  async cards(medicineIds: readonly string[]): Promise<ReadonlyMap<string, MedicineCard>> {
    if (medicineIds.length === 0) return new Map()
    const rows = await this.database.current
      .select(card)
      .from(product)
      .where(inArray(product.id, [...new Set(medicineIds)]))
    return new Map(rows.map((row) => [row.id, row]))
  }

  async isOffered(medicineId: string): Promise<boolean> {
    const rows = await this.database.current
      .select({ id: product.id })
      .from(product)
      .where(and(offered, eq(product.id, medicineId)))
    return rows.length > 0
  }
}
