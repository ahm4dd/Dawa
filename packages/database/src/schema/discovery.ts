import { boolean, integer, pgSchema, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const discovery = pgSchema('discovery')

const time = () => timestamp({ withTimezone: true })

export const request = discovery.table('request', {
  id: uuid().primaryKey().defaultRandom(),
  /** What people can say on the phone (FR-REQ-011). No command accepts it. */
  publicRef: text().notNull(),
  patientId: uuid().notNull(),
  state: text({ enum: ['DRAFT', 'OPEN', 'SATISFIED', 'HOLDING', 'CLOSED', 'EXPIRED'] })
    .notNull()
    .default('DRAFT'),
  createdAt: time().notNull().defaultNow(),
  submittedAt: time(),
  expiresAt: time(),
  closedByPatient: boolean().notNull().default(false),
  reopened: integer().notNull().default(0),
  /** The version of the parameters when it was asked (INV-06). */
  paramVersion: integer().notNull(),
})

export const requestLine = discovery.table('request_line', {
  id: uuid().primaryKey().defaultRandom(),
  requestId: uuid().notNull(),
  /** From 1, in the order of the patient. */
  position: smallint().notNull(),
  productId: uuid().notNull(),
  quantity: integer().notNull(),
})

export const broadcast = discovery.table('broadcast', {
  id: uuid().primaryKey().defaultRandom(),
  requestId: uuid().notNull(),
  pharmacyId: uuid().notNull(),
  createdAt: time().notNull().defaultNow(),
  answerUntil: time().notNull(),
})

export const response = discovery.table('response', {
  id: uuid().primaryKey().defaultRandom(),
  requestId: uuid().notNull(),
  requestLineId: uuid().notNull(),
  pharmacyId: uuid().notNull(),
  status: text({ enum: ['AVAILABLE', 'UNAVAILABLE'] }).notNull(),
  quantity: integer(),
  /** The member of staff. Null only for answers from before there were accounts. */
  answeredBy: uuid(),
  createdAt: time().notNull().defaultNow(),
  supersededAt: time(),
  /** When the patient was first shown this offer. */
  shownAt: time(),
})
