import { boolean, integer, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const reservationSchema = pgSchema('reservation')

const time = () => timestamp({ withTimezone: true })

export const reservation = reservationSchema.table('reservation', {
  id: uuid().primaryKey().defaultRandom(),
  requestId: uuid().notNull(),
  patientId: uuid().notNull(),
  pharmacyId: uuid().notNull(),
  state: text({ enum: ['PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED'] })
    .notNull()
    .default('PENDING_CONFIRMATION'),
  pickupCode: text().notNull(),
  createdAt: time().notNull().defaultNow(),
  confirmBy: time().notNull(),
  confirmedAt: time(),
  expiresAt: time(),
  collectedAt: time(),
})

export const reservationLine = reservationSchema.table('reservation_line', {
  reservationId: uuid().notNull(),
  requestId: uuid().notNull(),
  requestLineId: uuid().notNull(),
  responseId: uuid().notNull(),
  productId: uuid().notNull(),
  quantity: integer().notNull(),
  holdsLine: boolean().notNull().default(true),
})
