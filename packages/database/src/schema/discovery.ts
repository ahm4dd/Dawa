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
  /** Exactly one of these: a medicine of the list, a typed name, or when its text was deleted. */
  productId: uuid(),
  typedName: text(),
  typedDeletedAt: time(),
  /** Only with a typed name, and only if the patient knows them. */
  typedStrength: text(),
  typedForm: text(),
  /** An administrator has looked at the name, and nothing is to do (FR-CAT-021). */
  typedCheckedAt: time(),
  typedCheckedBy: uuid(),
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
  status: text({
    enum: ['AVAILABLE', 'PARTIAL', 'ALTERNATIVE', 'UNLISTED', 'UNAVAILABLE', 'NOT_ASKABLE'],
  }).notNull(),
  /** What the pharmacy has, and how much of it. Only for a positive answer (BR-01). */
  productId: uuid(),
  quantity: integer(),
  /** The member of staff. Null only for answers from before there were accounts. */
  answeredBy: uuid(),
  createdAt: time().notNull().defaultNow(),
  supersededAt: time(),
  /** When the patient was first shown this offer. */
  shownAt: time(),
})
