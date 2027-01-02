import { sql } from 'drizzle-orm'
import {
  date,
  doublePrecision,
  integer,
  pgSchema,
  smallint,
  text,
  time,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'

export const pharmacySchema = pgSchema('pharmacy')

export const pharmacy = pharmacySchema.table('pharmacy', {
  id: uuid().primaryKey().defaultRandom(),
  number: integer().notNull(),
  pausedAt: timestamp({ withTimezone: true }),
  /** Null while `pausedAt` is set means "until resumed". */
  pausedUntil: timestamp({ withTimezone: true }),
  pausedBy: uuid(),
  tradeNameCkb: text().notNull(),
  tradeNameAr: text().notNull(),
  tradeNameEn: text().notNull(),
  /** This and the next five are from its papers: all or none, and only for administrators. */
  legalName: text(),
  ownerName: text(),
  syndicateNo: text(),
  district: text(),
  latitude: doublePrecision(),
  longitude: doublePrecision(),
  /** Written by a trigger. */
  ownerChangedAt: timestamp({ withTimezone: true }),
  addressCkb: text().notNull(),
  addressAr: text().notNull(),
  addressEn: text().notNull(),
  phone: text().notNull(),
  state: text({ enum: ['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED', 'DEACTIVATED'] })
    .notNull()
    .default('PENDING'),
  stateReason: text({
    enum: ['LICENCE_EXPIRED', 'LICENCE_PROBLEM', 'OWNER_REQUEST', 'SAFETY', 'OTHER'],
  }),
  licenceNo: text(),
  licenceAuthority: text(),
  /** `YYYY-MM-DD`, the last valid day in Asia/Baghdad. */
  licenceExpiresOn: date(),
  /** The administrator who is named for the last decision. Null if the clock has decided. */
  decidedBy: uuid(),
  /** Written with every decision, also of the clock. The audit record then names `decidedBy`. */
  decidedAt: timestamp({ withTimezone: true }),
  hoursChangedBy: uuid(),
  hoursChangedAt: timestamp({ withTimezone: true }),
})

/** Checked by a person, and the licence has not ended (INV-21). Only for queries on this table. */
export const pharmacyIsActive = sql<boolean>`pharmacy.is_active("pharmacy")`

/** The usual hours. `closesAt` at or before `opensAt` means the next day. */
export const openingInterval = pharmacySchema.table('opening_interval', {
  id: uuid().primaryKey().defaultRandom(),
  pharmacyId: uuid().notNull(),
  /** 1 is Monday, 7 is Sunday. */
  weekday: smallint().notNull(),
  opensAt: time().notNull(),
  closesAt: time().notNull(),
})

/** One date that is not as usual, or a duty shift that comes on top (FR-PHA-016). */
export const scheduleException = pharmacySchema.table('schedule_exception', {
  id: uuid().primaryKey().defaultRandom(),
  pharmacyId: uuid().notNull(),
  /** `YYYY-MM-DD` in Asia/Baghdad. */
  day: date().notNull(),
  kind: text({ enum: ['CLOSED', 'SPECIAL', 'DUTY'] }).notNull(),
  opensAt: time(),
  closesAt: time(),
})

/** One row per person and pharmacy. It stays when somebody leaves, because their answers stay. */
export const staffMembership = pharmacySchema.table('staff_membership', {
  pharmacyId: uuid().notNull(),
  accountId: uuid().notNull(),
  role: text({ enum: ['ASSISTANT', 'PHARMACIST', 'OWNER'] }).notNull(),
  joinedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp({ withTimezone: true }),
})

/** What everybody calls it (FR-PHA-001). */
export const pharmacyName = {
  ckb: pharmacy.tradeNameCkb,
  ar: pharmacy.tradeNameAr,
  en: pharmacy.tradeNameEn,
}

/** What a patient may see of a pharmacy. The pause is missing on purpose (FR-PHA-022). */
export const pharmacyCard = {
  id: pharmacy.id,
  number: pharmacy.number,
  name: pharmacyName,
  addressCkb: pharmacy.addressCkb,
  addressAr: pharmacy.addressAr,
  addressEn: pharmacy.addressEn,
  phone: pharmacy.phone,
}
