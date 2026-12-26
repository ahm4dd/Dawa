import { integer, pgSchema, text, time, timestamp, uuid } from 'drizzle-orm/pg-core'

export const pharmacySchema = pgSchema('pharmacy')

export const pharmacy = pharmacySchema.table('pharmacy', {
  id: uuid().primaryKey().defaultRandom(),
  number: integer().notNull(),
  pausedAt: timestamp({ withTimezone: true }),
  /** Null while `pausedAt` is set means "until resumed". */
  pausedUntil: timestamp({ withTimezone: true }),
  addressCkb: text().notNull(),
  addressAr: text().notNull(),
  addressEn: text().notNull(),
  opensAt: time().notNull(),
  closesAt: time().notNull(),
  phone: text().notNull(),
})

/** What a patient may see of a pharmacy. The pause is missing on purpose (FR-PHA-022). */
export const pharmacyCard = {
  id: pharmacy.id,
  number: pharmacy.number,
  addressCkb: pharmacy.addressCkb,
  addressAr: pharmacy.addressAr,
  addressEn: pharmacy.addressEn,
  opensAt: pharmacy.opensAt,
  closesAt: pharmacy.closesAt,
  phone: pharmacy.phone,
}
