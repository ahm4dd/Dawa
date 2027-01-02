import { customType, jsonb, pgSchema, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core'

export const kernel = pgSchema('kernel')

const bytes = customType<{ data: Buffer }>({ dataType: () => 'bytea' })

/** What was done for a key of a browser, so that a repeat is not done again. For one day. */
export const command = kernel.table(
  'command',
  {
    accountId: uuid().notNull(),
    key: uuid().notNull(),
    fingerprint: bytes().notNull(),
    answer: jsonb(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  ({ accountId, key }) => [primaryKey({ columns: [accountId, key] })],
)
