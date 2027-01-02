import { boolean, integer, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const reservationSchema = pgSchema('reservation')

const time = () => timestamp({ withTimezone: true })

export const reservation = reservationSchema.table('reservation', {
  id: uuid().primaryKey().defaultRandom(),
  requestId: uuid().notNull(),
  patientId: uuid().notNull(),
  pharmacyId: uuid().notNull(),
  state: text({
    enum: [
      'PENDING_CONFIRMATION',
      'CONFIRMED',
      'COLLECTED',
      'DECLINED',
      'LAPSED',
      'EXPIRED',
      'NOT_DISPENSED',
      'CANCELLED_BY_PATIENT',
      'CANCELLED_BY_PHARMACY',
    ],
  })
    .notNull()
    .default('PENDING_CONFIRMATION'),
  pickupCode: text().notNull(),
  createdAt: time().notNull().defaultNow(),
  confirmBy: time().notNull(),
  confirmedAt: time(),
  expiresAt: time(),
  /** Fixed together with `expiresAt`. */
  remindAt: time(),
  collectedAt: time(),
  /** When it ended without collection. */
  endedAt: time(),
  confirmedBy: uuid(),
  declinedBy: uuid(),
  collectedBy: uuid(),
  /** Who ended it at the pharmacy after it was set aside. */
  endedBy: uuid(),
  declineReason: text({ enum: ['OUT_OF_STOCK', 'CANNOT_HOLD', 'OTHER'] }),
  cancelReason: text({ enum: ['PHARMACY_INACTIVE', 'OUT_OF_STOCK', 'CANNOT_HOLD', 'OTHER'] }),
  refusalReason: text({ enum: ['PRESCRIPTION', 'CLINICAL', 'OTHER'] }),
  /** The recalls that the staff had checked when they handed it over (FR-ADM-044). */
  checkedRecalls: uuid().array().notNull().default([]),
  /** The version of the parameters that its newest deadline comes from (INV-06). */
  paramVersion: integer().notNull(),
})

export const reservationLine = reservationSchema.table('reservation_line', {
  reservationId: uuid().notNull(),
  requestId: uuid().notNull(),
  requestLineId: uuid().notNull(),
  responseId: uuid().notNull(),
  productId: uuid().notNull(),
  quantity: integer().notNull(),
  holdsLine: boolean().notNull().default(true),
  isKeptBack: boolean().notNull().default(false),
})
