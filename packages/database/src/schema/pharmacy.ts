import { integer, pgSchema, text, time, timestamp, uuid } from 'drizzle-orm/pg-core'

export const pharmacySchema = pgSchema('pharmacy')

export const pharmacy = pharmacySchema.table('pharmacy', {
  id: uuid().primaryKey().defaultRandom(),
  number: integer().notNull(),
  pausedAt: timestamp({ withTimezone: true }),
  /** Null while `pausedAt` is set means "until resumed". */
  pausedUntil: timestamp({ withTimezone: true }),
  pausedBy: uuid(),
  addressCkb: text().notNull(),
  addressAr: text().notNull(),
  addressEn: text().notNull(),
  opensAt: time().notNull(),
  closesAt: time().notNull(),
  phone: text().notNull(),
})

/** One row per person and pharmacy. It stays when somebody leaves, because their answers stay. */
export const staffMembership = pharmacySchema.table('staff_membership', {
  pharmacyId: uuid().notNull(),
  accountId: uuid().notNull(),
  role: text({ enum: ['ASSISTANT', 'PHARMACIST', 'OWNER'] }).notNull(),
  joinedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp({ withTimezone: true }),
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
