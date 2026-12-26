import { Database } from '@dawa/database'
import { readCatalogue, readSource } from '@dawa/medicines'
import { Injectable } from '@nestjs/common'
import { sql } from 'drizzle-orm'

import { searchKey, simplify } from '@/modules/catalogue/domain/search.js'

import type { ImportReport, OfficialList } from '@/modules/catalogue/application/official-list.js'
import type { CatalogueEntry } from '@dawa/medicines'
import type { SQL } from 'drizzle-orm'

const OFFICIAL_KEY = sql.raw('code, name, strength, route, official_form')

/** The list goes to the database as one value, so four thousand rows are one statement. */
const listed = (entries: readonly CatalogueEntry[]): SQL => sql`
  jsonb_to_recordset(${JSON.stringify(
    entries.map((entry) => ({
      code: entry.code,
      name: entry.name,
      strength: entry.strength,
      route: entry.route,
      official_form: entry.form,
      form: entry.kind,
      controlled: entry.controlled,
      names: namesOf(entry),
    })),
  )}::jsonb) AS listed (
    code text, name text, strength text, route text, official_form text,
    form text, controlled boolean, names jsonb
  )`

function namesOf(entry: CatalogueEntry): { language: string; name: string; search_key: string }[] {
  const { spellings } = entry
  return [
    {
      language: 'en',
      name: entry.name,
      search_key: searchKey({ ...entry, officialForm: entry.form }),
    },
    ...(['en', 'ckb', 'ar'] as const).flatMap((language) =>
      spellings[language].map((name) => ({ language, name, search_key: simplify(name) })),
    ),
  ]
}

@Injectable()
export class DrizzleOfficialList implements OfficialList {
  constructor(private readonly database: Database) {}

  async import(): Promise<ImportReport> {
    const db = this.database.current
    const entries = readCatalogue()
    const { source } = readSource()
    const count = async (statement: SQL): Promise<Record<string, number>> => {
      const { rows } = (await db.execute(statement)) as unknown as {
        rows: Record<string, number>[]
      }
      return rows[0] ?? {}
    }
    // Two servers may start at the same time.
    await db.execute(sql`SELECT pg_advisory_xact_lock(hashtext('catalogue.import'))`)
    const { added = 0, changed = 0 } = await count(sql`
      WITH stored AS (
        INSERT INTO catalogue.product AS p
          (${OFFICIAL_KEY}, form, controlled, source, status)
        SELECT ${OFFICIAL_KEY}, form, controlled, ${source}, 'active' FROM ${listed(entries)}
        ON CONFLICT (${OFFICIAL_KEY}) DO UPDATE
          SET form = excluded.form, controlled = excluded.controlled, source = excluded.source,
              -- A recall is the decision of a person. A list does not end it.
              status = CASE WHEN p.status = 'recalled' THEN 'recalled' ELSE 'active' END
          WHERE (p.form, p.controlled, p.source) IS DISTINCT FROM
                (excluded.form, excluded.controlled, excluded.source) OR p.status = 'hidden'
        RETURNING xmax = 0 AS is_new
      )
      SELECT count(*) FILTER (WHERE is_new)::int AS added,
             count(*) FILTER (WHERE NOT is_new)::int AS changed FROM stored`)
    const { hidden = 0 } = await count(sql`
      WITH gone AS (
        UPDATE catalogue.product p SET status = 'hidden'
        WHERE p.status = 'active' AND NOT EXISTS (
          SELECT FROM ${listed(entries)}
          WHERE (listed.code, listed.name, listed.strength, listed.route, listed.official_form) =
                (p.code, p.name, p.strength, p.route, p.official_form))
        RETURNING 1
      )
      SELECT count(*)::int AS hidden FROM gone`)
    await this.#storeNames(entries)
    return { total: entries.length, added, changed, hidden }
  }

  async #storeNames(entries: readonly CatalogueEntry[]): Promise<void> {
    await this.database.current.execute(sql`
      WITH wanted AS (
        SELECT p.id AS product_id, n.language, n.name, n.search_key
        FROM ${listed(entries)}
        JOIN catalogue.product p USING (${OFFICIAL_KEY})
        CROSS JOIN jsonb_to_recordset(listed.names)
          AS n (language text, name text, search_key text)
      ), gone AS (
        DELETE FROM catalogue.product_name o
        WHERE NOT EXISTS (
          SELECT FROM wanted w
          WHERE (w.product_id, w.language, w.name) = (o.product_id, o.language, o.name))
      )
      INSERT INTO catalogue.product_name AS o (product_id, language, name, search_key)
      SELECT DISTINCT ON (product_id, language, name) product_id, language, name, search_key
      FROM wanted
      ON CONFLICT (product_id, language, name) DO UPDATE SET search_key = excluded.search_key
      WHERE o.search_key <> excluded.search_key`)
  }
}
