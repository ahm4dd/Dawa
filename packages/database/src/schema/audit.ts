import { bigint, jsonb, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const audit = pgSchema('audit')

/** Written by triggers and by `audit.write_event`, never with an INSERT of our own. */
export const auditRecord = audit.table('record', {
  seq: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  recordedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  actorType: text({
    enum: ['patient', 'staff', 'admin', 'researcher', 'operator', 'system', 'unknown'],
  }).notNull(),
  /** The ID of an account. For a patient a code that is another one every day. */
  actorId: text(),
  pharmacyId: uuid(),
  channel: text({ enum: ['web', 'command', 'system'] }).notNull(),
  action: text().notNull(),
  entityType: text().notNull(),
  entityId: text(),
  before: jsonb().$type<Record<string, unknown>>(),
  after: jsonb().$type<Record<string, unknown>>(),
  correlationId: uuid().notNull(),
})
