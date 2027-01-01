import { Database } from '@dawa/database'
import { readCatalogue, readControlledNames, readSource } from '@dawa/medicines'
import { Injectable } from '@nestjs/common'
import { sql } from 'drizzle-orm'

import { searchKey, wordsOf } from '@/modules/catalogue/domain/policies/search.js'

import type {
  ImportReport,
  OfficialList,
} from '@/modules/catalogue/application/ports/official-list.js'
import type { CatalogueEntry } from '@dawa/medicines'
import type { SQL } from 'drizzle-orm'

const OFFICIAL_KEY = sql.raw('code, name, strength, route, official_form')

/** The list goes to the database as one value, so four thousand rows are one statement. */
const listed = (entries: readonly CatalogueEntry[], withUnchecked = false): SQL => sql`
  jsonb_to_recordset(${JSON.stringify(
    entries.map((entry) => ({
      code: entry.code,
      name: entry.name,
      strength: entry.strength,
      route: entry.route,
      official_form: entry.form,
      form: entry.kind,
      controlled: entry.controlled,
      family: entry.family.key,
      title: entry.family.title,
      names: namesOf(entry, withUnchecked),
    })),
  )}::jsonb) AS listed (
    code text, name text, strength text, route text, official_form text,
    form text, controlled boolean, family text, title text, names jsonb
  )`

interface StoredName {
  readonly language: string
  readonly name: string
  readonly kind: string
  readonly checked: boolean
  readonly search_key: string
}

function namesOf(entry: CatalogueEntry, withUnchecked: boolean): StoredName[] {
  return [
    {
      language: 'en',
      name: entry.name,
      kind: 'official',
      checked: true,
      search_key: searchKey({ ...entry, officialForm: entry.form, family: entry.family.key }),
    },
    ...entry.names
      .filter(({ checked, name }) => (checked || withUnchecked) && name !== entry.name)
      .map(({ language, kind, name, checked }) => ({
        language,
        name,
        kind,
        checked,
        search_key: wordsOf(name).join(' '),
      })),
  ]
}

@Injectable()
export class DrizzleOfficialList implements OfficialList {
  constructor(private readonly database: Database) {}

  async import(withUnchecked: boolean): Promise<ImportReport> {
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
          (${OFFICIAL_KEY}, form, controlled, family, title, source, status)
        SELECT ${OFFICIAL_KEY}, form, controlled, family, title, ${source}, 'active' FROM ${listed(entries)}
        ON CONFLICT (${OFFICIAL_KEY}) DO UPDATE
          SET form = excluded.form, controlled = excluded.controlled, source = excluded.source,
              family = excluded.family, title = excluded.title,
              -- A recall is the decision of a person. A list does not end it.
              status = CASE WHEN p.status = 'recalled' THEN 'recalled' ELSE 'active' END
          WHERE (p.form, p.controlled, p.source, p.family, p.title) IS DISTINCT FROM
                (excluded.form, excluded.controlled, excluded.source, excluded.family,
                 excluded.title) OR p.status = 'hidden'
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
    await this.#storeNames(entries, withUnchecked)
    return { total: entries.length, added, changed, hidden }
  }

  async #storeNames(entries: readonly CatalogueEntry[], withUnchecked: boolean): Promise<void> {
    await this.database.current.execute(sql`
      WITH wanted AS (
        SELECT p.id AS product_id, n.language, n.name, n.search_key, n.kind, n.checked
        FROM ${listed(entries, withUnchecked)}
        JOIN catalogue.product p USING (${OFFICIAL_KEY})
        CROSS JOIN jsonb_to_recordset(listed.names)
          AS n (language text, name text, search_key text, kind text, checked boolean)
      ), gone AS (
        DELETE FROM catalogue.product_name o
        WHERE NOT EXISTS (
          SELECT FROM wanted w
          WHERE (w.product_id, w.language, w.name) = (o.product_id, o.language, o.name))
      )
      INSERT INTO catalogue.product_name AS o
        (product_id, language, name, search_key, kind, checked)
      SELECT DISTINCT ON (product_id, language, name)
        product_id, language, name, search_key, kind, checked
      FROM wanted
      ON CONFLICT (product_id, language, name) DO UPDATE
        SET search_key = excluded.search_key, kind = excluded.kind, checked = excluded.checked
      WHERE (o.search_key, o.kind, o.checked) IS DISTINCT FROM
            (excluded.search_key, excluded.kind, excluded.checked)`)
    const controlled = new Set(readControlledNames().map((name) => wordsOf(name).join(' ')))
    const wanted = sql`SELECT jsonb_array_elements_text(${JSON.stringify([...controlled])}::jsonb)`
    await this.database.current.execute(sql`
      DELETE FROM catalogue.controlled_name WHERE added_at IS NULL AND search_key NOT IN (${wanted})`)
    // What an administrator has blocked, or allowed again, is not for the list to decide.
    await this.database.current.execute(sql`
      UPDATE catalogue.controlled_name SET official = false
      WHERE official AND search_key NOT IN (${wanted})`)
    await this.database.current.execute(sql`
      INSERT INTO catalogue.controlled_name AS c (search_key, official)
      SELECT name, true FROM (${wanted}) AS w (name)
      ON CONFLICT (search_key) DO UPDATE SET official = true WHERE NOT c.official`)
  }
}
