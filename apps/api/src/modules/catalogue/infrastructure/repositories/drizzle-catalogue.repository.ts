import { Database } from '@dawa/database'
import { controlledName, product, productName, recall } from '@dawa/database/catalogue'
import { Injectable } from '@nestjs/common'
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'

import { LONG } from '@/modules/catalogue/domain/policies/search.js'

import type {
  CatalogueMedicine,
  CatalogueRepository,
  MedicineCard,
  OtherName,
  RecallNotice,
} from '@/modules/catalogue/application/ports/catalogue.repository.js'
import type { SQL } from 'drizzle-orm'

/**
 * Low enough for one mistake: "lepit" for Lipitor needs the lower one. Whatever is too far off is
 * ranked out.
 */
const leastSimilarity = (words: readonly string[]): string =>
  words.some(({ length }) => length === LONG) ? '0.2' : '0.3'

/** INV-09: the triggers refuse what this would let through. */
const offered = and(eq(product.status, 'active'), eq(product.controlled, false))

/** Of these medicines, all packs are recalled. */
const wholly = and(eq(product.status, 'recalled'), eq(product.controlled, false))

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

  async controlledNames(): Promise<string[]> {
    const rows = await this.database.current
      .select({ searchKey: controlledName.searchKey })
      .from(controlledName)
      .where(eq(controlledName.inForce, true))
    return rows.map(({ searchKey }) => searchKey)
  }

  async namesControlled(text: string): Promise<boolean> {
    const { rows } = (await this.database.current.execute(
      sql`SELECT catalogue.names_controlled(${text}) AS found`,
    )) as unknown as { rows: { found: boolean }[] }
    return rows[0]?.found !== false
  }

  async harmlessWords(words: readonly string[]): Promise<ReadonlySet<string>> {
    const rows = await Promise.all(
      [...new Set(words)].map(async (word) => {
        const [row] = await this.database.current
          .select({ id: productName.productId })
          .from(productName)
          .innerJoin(product, eq(product.id, productName.productId))
          // The first one can use the index. The second one looks for the whole word.
          .where(
            and(
              offered,
              sql`${productName.searchKey} LIKE ${`%${word}%`}`,
              sql`${word} = ANY (string_to_array(${productName.searchKey}, ' '))`,
            ),
          )
          .limit(1)
        return row ? [word] : []
      }),
    )
    return new Set(rows.flat())
  }

  async find(
    words: readonly string[],
    { form, isSimilarEnough, among = 'offered' }: Parameters<CatalogueRepository['find']>[1],
  ): Promise<CatalogueMedicine[]> {
    return this.database.transaction(async () => {
      const database = this.database.current
      if (isSimilarEnough) {
        // PostgreSQL believes that comparing two texts costs nothing, and would read every name
        // instead of using the index: 145 ms for 20,000 medicines, and not 10 (NFR-PERF-03).
        await database.execute(sql`
          SELECT set_config('pg_trgm.word_similarity_threshold', ${leastSimilarity(words)}, true),
            set_config('enable_seqscan', 'off', true)`)
      }
      return this.#withNames(
        and(
          { offered, recalled: wholly, all: undefined }[among],
          form && eq(product.form, form),
          ...words.map((word) => withWord(word, isSimilarEnough)),
        ),
      )
    })
  }

  async family(medicineId: string): Promise<CatalogueMedicine[]> {
    return this.#withNames(
      and(
        offered,
        sql`${product.family} = (
          SELECT p.family FROM ${product} p
          WHERE p.id = ${medicineId}::uuid AND p.status = 'active' AND NOT p.controlled)`,
      ),
    )
  }

  async #withNames(which: SQL | undefined): Promise<CatalogueMedicine[]> {
    const rows = await this.database.current
      .select({ ...card, family: product.family, title: product.title })
      .from(product)
      .where(which)
      .orderBy(...inOrder)
    const names = Map.groupBy(
      await this.otherNames(rows.map(({ id }) => id)),
      ({ medicineId }) => medicineId,
    )
    const namesOf = (id: string, wanted: OtherName['kind']): string[] =>
      (names.get(id) ?? []).filter(({ kind }) => kind === wanted).map(({ name }) => name)
    return rows.map((row) => ({
      ...row,
      spellings: namesOf(row.id, 'spelling'),
      ingredients: namesOf(row.id, 'ingredient'),
      brands: namesOf(row.id, 'brand'),
    }))
  }

  async otherNames(medicineIds: readonly string[]): Promise<OtherName[]> {
    const rows = await this.database.current
      .select({
        medicineId: productName.productId,
        kind: productName.kind,
        language: productName.language,
        name: productName.name,
        checked: productName.checked,
      })
      .from(productName)
      // One parameter, however many medicines fit.
      .where(
        and(
          sql`${productName.productId} = ANY (${`{${medicineIds.join(',')}}`}::uuid[])`,
          ne(productName.kind, 'official'),
        ),
      )
      .orderBy(asc(productName.name), asc(productName.language), asc(productName.productId))
    return rows.flatMap(({ kind, ...row }) => (kind === 'official' ? [] : [{ ...row, kind }]))
  }

  async recallsOf(medicineIds: readonly string[]): Promise<ReadonlyMap<string, RecallNotice[]>> {
    if (medicineIds.length === 0) return new Map()
    const rows = await this.database.current
      .select({
        id: recall.id,
        medicineId: recall.productId,
        brand: recall.brand,
        batch: recall.batch,
        authority: recall.authority,
        reference: recall.reference,
        issuedOn: recall.issuedOn,
      })
      .from(recall)
      .where(and(isNull(recall.endedAt), inArray(recall.productId, [...medicineIds])))
      .orderBy(desc(recall.recordedAt), asc(recall.id))
    const found = new Map<string, RecallNotice[]>()
    for (const { medicineId, ...notice } of rows) {
      found.set(medicineId, [...(found.get(medicineId) ?? []), notice])
    }
    return found
  }

  async cards(medicineIds: readonly string[]): Promise<ReadonlyMap<string, MedicineCard>> {
    if (medicineIds.length === 0) return new Map()
    const rows = await this.database.current
      .select(card)
      .from(product)
      .where(inArray(product.id, [...new Set(medicineIds)]))
    const recalled = await this.recallsOf(rows.map(({ id }) => id))
    return new Map(
      rows.map((row) => {
        const recalls = recalled.get(row.id)
        return [row.id, recalls ? { ...row, recalls } : row]
      }),
    )
  }

  async lockOffered(medicineIds: readonly string[]): Promise<ReadonlySet<string>> {
    const rows = await this.database.current
      .select({ id: product.id })
      .from(product)
      .where(and(offered, inArray(product.id, [...medicineIds])))
      .orderBy(asc(product.id))
      .for('share')
    return new Set(rows.map(({ id }) => id))
  }
}
