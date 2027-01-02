import { integer, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const notify = pgSchema('notify')

const time = () => timestamp({ withTimezone: true })

/** A browser of a person that gets alerts (CR-37). */
export const target = notify.table('target', {
  id: uuid().primaryKey().defaultRandom(),
  accountId: uuid().notNull(),
  /** Its address at a push service, and its two keys. */
  endpoint: text().notNull(),
  p256dh: text().notNull(),
  auth: text().notNull(),
  /** Our public key at that time. With another one, the push service refuses. */
  serverKey: text().notNull(),
  device: text(),
  createdAt: time().notNull(),
  lastConfirmedAt: time(),
  /** The push service does not know this browser any more. */
  brokenAt: time(),
})

/** One alert to one device, and how it ended (FR-NOT-011). */
export const delivery = notify.table('delivery', {
  id: uuid().primaryKey().defaultRandom(),
  targetId: uuid().notNull(),
  kind: text({ enum: ['TEST', 'REQUEST', 'RESERVATION', 'RECALL', 'CHECK'] }).notNull(),
  /** What it is about. All null for a test. */
  pharmacyId: uuid(),
  requestId: uuid(),
  reservationId: uuid(),
  recallId: uuid(),
  /** When a check was due. */
  dueAt: time(),
  /** From 1. Only a reservation is announced more than once (FR-NOT-016). */
  round: integer().notNull().default(1),
  receiptHash: text(),
  createdAt: time().notNull(),
  expiresAt: time().notNull(),
  sentAt: time(),
  failedAt: time(),
  failure: text(),
  confirmedAt: time(),
})
