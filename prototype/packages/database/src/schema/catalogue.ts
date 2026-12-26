import { integer, pgSchema, text, uuid } from 'drizzle-orm/pg-core'

export const catalogue = pgSchema('catalogue')

export const product = catalogue.table('product', {
  id: uuid().primaryKey().defaultRandom(),
  position: integer().notNull(),
  name: text().notNull(),
  strength: text().notNull(),
  form: text({ enum: ['tablet', 'capsule', 'inhaler', 'pen', 'sachet', 'syrup'] }).notNull(),
  searchCkb: text().array().notNull().default([]),
  searchAr: text().array().notNull().default([]),
})
