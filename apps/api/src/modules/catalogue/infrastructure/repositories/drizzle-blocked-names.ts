import { Database } from '@dawa/database'
import { controlledName } from '@dawa/database/catalogue'
import { Injectable } from '@nestjs/common'
import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm'

import type {
  BlockedNameRepository,
  StoredBlockedName,
} from '@/modules/catalogue/application/ports/blocked-name.repository.js'

const { searchKey, written, official, addedAt, removedAt } = controlledName
const byAdministrator = and(eq(official, false), isNotNull(addedAt), isNull(removedAt))

@Injectable()
export class DrizzleBlockedNames implements BlockedNameRepository {
  constructor(private readonly database: Database) {}

  async list(): Promise<StoredBlockedName[]> {
    const rows = await this.database.current
      .select({ key: searchKey, name: written, at: addedAt })
      .from(controlledName)
      .where(byAdministrator)
      .orderBy(desc(addedAt), searchKey)
    return rows.flatMap(({ key, name, at }) => (name && at ? [{ key, name, at }] : []))
  }

  async block({ key, by, at, ...name }: Parameters<BlockedNameRepository['block']>[0]) {
    const added = { written: name.written, addedAt: at, addedBy: by }
    await this.database.inTransaction
      .insert(controlledName)
      .values({ searchKey: key, ...added })
      .onConflictDoUpdate({
        target: searchKey,
        set: { ...added, removedAt: null, removedBy: null },
        setWhere: sql`${addedAt} IS NULL OR ${removedAt} IS NOT NULL`,
      })
  }

  async hitsOffered(key: string): Promise<boolean> {
    // The first condition is quick and lets too many through, the second one is the real rule.
    // `search_key` would not do: it holds a word only once, and a name can repeat one.
    const { rows } = (await this.database.inTransaction.execute(sql`
      SELECT (SELECT joined FROM catalogue.controlled_name WHERE search_key = ${key}) = ''
        OR EXISTS (
        SELECT FROM (
          SELECT n.name FROM catalogue.product_name n
          JOIN catalogue.product p ON p.id = n.product_id
          WHERE p.status = 'active' AND NOT p.controlled
          -- The search finds and shows these too, and they can differ from every name.
          UNION SELECT unnest(ARRAY[title, family]) FROM catalogue.product
          WHERE status = 'active' AND NOT controlled
          UNION SELECT concat_ws(' ', official_form, route) FROM catalogue.product
        ) AS listed (text)
        WHERE strpos(replace(catalogue.comparable(text), ' ', ''),
            (SELECT joined FROM catalogue.controlled_name WHERE search_key = ${key})) > 0
          AND catalogue.names_controlled(text)) AS hits`)) as unknown as {
      rows: { hits: boolean }[]
    }
    return rows[0]?.hits !== false
  }

  async allow({ key, by, at }: Parameters<BlockedNameRepository['allow']>[0]): Promise<boolean> {
    const rows = await this.database.inTransaction
      .update(controlledName)
      .set({ removedAt: at, removedBy: by })
      .where(and(eq(searchKey, key), byAdministrator))
      .returning({ key: searchKey })
    return rows.length > 0
  }
}
