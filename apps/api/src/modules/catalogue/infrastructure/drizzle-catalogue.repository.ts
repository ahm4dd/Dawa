import { Database } from '@dawa/database'
import { controlledName, product, productName } from '@dawa/database/catalogue'
import { Injectable } from '@nestjs/common'
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm'

import { LONG } from '@/modules/catalogue/domain/search.js'

import type {
  CatalogueMedicine,
  CataloguePage,
  CatalogueRepository,
  Form,
  MedicineCard,
} from '@/modules/catalogue/application/catalogue.repository.js'
import type { SQL } from 'drizzle-orm'

/** Low enough for one mistake in a word of five letters. Whatever is too far off is ranked out. */
const LEAST_SIMILARITY = '0.3'

type OtherNames = Pick<CatalogueMedicine, 'spellings' | 'brands'>
const NO_NAMES: OtherNames = { spellings: [], brands: [] }

/** INV-09: the triggers refuse what this would let through. */
const offered = and(eq(product.status, 'active'), eq(product.controlled, false))

const card = {
  id: product.id,
  name: product.name,
  strength: product.strength,
  form: product.form,
  // Medicines from before the official list have none.
  officialForm: sql<string>`coalesce(${product.officialForm}, '')`,
  route: sql<string>`coalesce(${product.route}, '')`,
}

/** The medicines with a name that holds the word, or one that is written in a similar way. */
function withWord(word: string, isSimilarEnough: boolean): SQL {
  const plain = word.replaceAll(/[\\%_]/gu, String.raw`\$&`)
  // One or two letters count only at the beginning of a word, as in the ranking.
  const holds =
    word.length > 2
      ? sql`n.search_key LIKE ${`%${plain}%`}`
      : sql`(n.search_key LIKE ${`${plain}%`} OR n.search_key LIKE ${`% ${plain}%`})`
  // The operator, unlike the function, uses the index.
  const similar = isSimilarEnough && word.length >= LONG ? sql`OR ${word} <% n.search_key` : sql``
  return sql`${product.id} IN (
    SELECT n.product_id FROM ${productName} n WHERE ${holds} ${similar})`
}

const inOrder = [asc(product.name), asc(product.strength), asc(product.id)]

@Injectable()
export class DrizzleCatalogueRepository implements CatalogueRepository {
  constructor(private readonly database: Database) {}

  async isControlled(text: string): Promise<boolean> {
    const rows = await this.database.current
      .select({ searchKey: controlledName.searchKey })
      .from(controlledName)
      .where(sql`starts_with(${`${text} `}, ${controlledName.searchKey} || ' ')`)
      .limit(1)
    return rows.length > 0
  }

  async beginning(most: number, form?: Form): Promise<CataloguePage> {
    const which = and(offered, form && eq(product.form, form))
    const database = this.database.current
    const medicines = await database
      .select(card)
      .from(product)
      .where(which)
      .orderBy(...inOrder)
      .limit(most)
    return { total: await database.$count(product, which), medicines }
  }

  async find(
    words: readonly string[],
    { form, isSimilarEnough }: { readonly form?: Form; readonly isSimilarEnough: boolean },
  ): Promise<CatalogueMedicine[]> {
    return this.database.transaction(async () => {
      const database = this.database.current
      if (isSimilarEnough) {
        await database.execute(
          sql`SELECT set_config('pg_trgm.word_similarity_threshold', ${LEAST_SIMILARITY}, true)`,
        )
      }
      const rows = await database
        .select(card)
        .from(product)
        .where(
          and(
            offered,
            form && eq(product.form, form),
            ...words.map((word) => withWord(word, isSimilarEnough)),
          ),
        )
        .orderBy(...inOrder)
      const names = await this.#otherNames(rows.map(({ id }) => id))
      return rows.map((row) => ({ ...row, ...(names.get(row.id) ?? NO_NAMES) }))
    })
  }

  async #otherNames(ids: readonly string[]): Promise<ReadonlyMap<string, OtherNames>> {
    const rows = await this.database.current
      .select({ id: productName.productId, kind: productName.kind, name: productName.name })
      .from(productName)
      .where(
        and(
          ne(productName.kind, 'official'),
          // One parameter, however many medicines fit.
          sql`${productName.productId} = ANY (${`{${ids.join(',')}}`}::uuid[])`,
        ),
      )
      .orderBy(asc(productName.name))
    const names = new Map<string, { spellings: string[]; brands: string[] }>()
    for (const { id, kind, name } of rows) {
      const own = names.get(id) ?? { spellings: [], brands: [] }
      own[kind === 'brand' ? 'brands' : 'spellings'].push(name)
      names.set(id, own)
    }
    return names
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
