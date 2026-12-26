import { bigint, boolean, jsonb, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const identity = pgSchema('identity')

const time = () => timestamp({ withTimezone: true })

export const account = identity.table('account', {
  id: uuid().primaryKey().defaultRandom(),
  kind: text({ enum: ['patient', 'staff', 'admin', 'researcher'] }).notNull(),
  /** Always null for a patient. */
  name: text(),
  state: text({ enum: ['ACTIVE', 'SUSPENDED'] })
    .notNull()
    .default('ACTIVE'),
  isDemo: boolean().notNull().default(false),
  createdAt: time().notNull().defaultNow(),
})

export const patientProfile = identity.table('patient_profile', {
  accountId: uuid().primaryKey(),
  confirmedAdultAt: time().notNull(),
})

export const acceptance = identity.table('acceptance', {
  accountId: uuid().notNull(),
  document: text({ enum: ['privacy', 'terms'] }).notNull(),
  version: text().notNull(),
  acceptedAt: time().notNull().defaultNow(),
})

export const invitation = identity.table('invitation', {
  id: uuid().primaryKey().defaultRandom(),
  codeHash: text().notNull(),
  purpose: text({ enum: ['JOIN', 'NEW_DEVICE'] }).notNull(),
  kind: text({ enum: ['patient', 'staff', 'admin'] }).notNull(),
  accountId: uuid().notNull(),
  name: text(),
  role: text({ enum: ['ASSISTANT', 'PHARMACIST', 'OWNER'] }),
  pharmacyId: uuid(),
  issuedBy: uuid(),
  issuedAt: time().notNull().defaultNow(),
  expiresAt: time().notNull(),
  usedAt: time(),
  revokedAt: time(),
})

/** What NestJS stores for a session. `id` is the SHA-256 of the token in the cookie. */
export const session = identity.table('session', {
  id: text().primaryKey(),
  accountId: uuid().notNull(),
  createdAt: time().notNull(),
  expiresAt: time().notNull(),
  lastActiveAt: time().notNull(),
  mfa: text({ enum: ['pending', 'verified'] }),
  metadata: jsonb().$type<Record<string, unknown>>(),
})

export const passkey = identity.table('passkey', {
  id: text().primaryKey(),
  accountId: uuid().notNull(),
  userHandle: text().notNull(),
  publicKey: text().notNull(),
  algorithm: text({ enum: ['ES256', 'RS256', 'EdDSA'] }).notNull(),
  counter: bigint({ mode: 'number' }).notNull(),
  transports: text().array(),
  createdAt: time().notNull(),
  lastUsedAt: time(),
})

export const passkeyChallenge = identity.table('passkey_challenge', {
  id: text().primaryKey(),
  type: text({ enum: ['registration', 'authentication'] }).notNull(),
  accountId: uuid(),
  userHandle: text(),
  createdAt: time().notNull(),
  expiresAt: time().notNull(),
})
