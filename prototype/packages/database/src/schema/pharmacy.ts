import { integer, pgSchema, uuid } from 'drizzle-orm/pg-core'

export const pharmacySchema = pgSchema('pharmacy')

export const pharmacy = pharmacySchema.table('pharmacy', {
  id: uuid().primaryKey().defaultRandom(),
  number: integer().notNull(),
})
