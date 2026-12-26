import { integer, jsonb, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const admin = pgSchema('admin')

/** The limits and times of SRS Appendix B. Only migrations write here. */
export const parameter = admin.table('parameter', {
  id: text().primaryKey(),
  standard: integer().notNull(),
  least: integer().notNull(),
  most: integer().notNull(),
  unit: text().notNull(),
  mode: text({ enum: ['LIVE', 'FIXED'] }).notNull(),
})

/** Every change is a new version with all values. No version ever changes (INV-06). */
export const parameterSet = admin.table('parameter_set', {
  version: integer().primaryKey(),
  values: jsonb().$type<Readonly<Record<string, number>>>().notNull(),
  /** Written by the database. */
  changes: jsonb().$type<Readonly<Record<string, { from: number | null; to: number }>>>().notNull(),
  changedBy: uuid(),
  reason: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
})
