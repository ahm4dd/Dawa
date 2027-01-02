import { Database } from '@dawa/database'
import { delivery, target } from '@dawa/database/notification'
import { Injectable } from '@nestjs/common'
import { and, eq, inArray, isNull, lt, sql } from 'drizzle-orm'

import { NOT_NEEDED } from '@/modules/notification/application/ports/alerts.js'

import type { Alerts, ReadyAlert, Work } from '@/modules/notification/application/ports/alerts.js'

const isNotOver = sql`${delivery.expiresAt} > now()`

const KINDS = {
  request: 'REQUEST',
  reservation: 'RESERVATION',
  recall: 'RECALL',
  check: 'CHECK',
} as const

interface Concerned {
  readonly pharmacyId: string | null
  readonly requestId: string | null
  readonly reservationId: string | null
  readonly recallId: string | null
  readonly dueAt: Date | null
}

/** The database allows exactly these five (`delivery_about`). */
const aboutOf = ({
  pharmacyId,
  requestId,
  reservationId,
  recallId,
  dueAt,
}: Concerned): ReadyAlert['about'] => {
  if (pharmacyId && requestId) return { kind: 'request', requestId, pharmacyId }
  if (pharmacyId && reservationId) return { kind: 'reservation', reservationId, pharmacyId }
  if (pharmacyId && recallId) return { kind: 'recall', recallId, pharmacyId }
  if (pharmacyId && dueAt) return { kind: 'check', dueAt, pharmacyId }
  return { kind: 'test' }
}

@Injectable()
export class DrizzleAlerts implements Alerts {
  constructor(private readonly database: Database) {}

  async addTest(targetId: string, createdAt: Date, expiresAt: Date): Promise<string> {
    const db = this.database.inTransaction
    await db.delete(delivery).where(and(eq(delivery.targetId, targetId), eq(delivery.kind, 'TEST')))
    const [row] = await db
      .insert(delivery)
      .values({ targetId, kind: 'TEST', createdAt, expiresAt })
      .returning({ id: delivery.id })
    if (!row) throw new Error('The alert was not stored')
    return row.id
  }

  async add(
    work: Work,
    accountIds: readonly string[],
    { now, expiresAt, round }: { now: Date; expiresAt: Date; round: number },
  ): Promise<string[]> {
    const { kind, pharmacyId, ...which } = work
    const isThere = and(inArray(target.accountId, [...accountIds]), isNull(target.brokenAt))
    const isOlder = work.kind === 'check' ? lt(target.createdAt, work.dueAt) : undefined
    const db = this.database.inTransaction
    const devices = await db
      .select({ targetId: target.id })
      .from(target)
      .where(and(isThere, isOlder))
      // The same order for everybody, so that two runs of one job do not wait for each other.
      .orderBy(target.id)
    if (devices.length === 0) return []
    const about = { kind: KINDS[kind], pharmacyId, ...which, round, createdAt: now, expiresAt }
    const added = await db
      .insert(delivery)
      .values(devices.map(({ targetId }) => ({ targetId, ...about })))
      .onConflictDoNothing()
      .returning({ id: delivery.id })
    return added.map(({ id }) => id)
  }

  async take(alertId: string, receiptHash: string): Promise<ReadyAlert | undefined> {
    const { endpoint, p256dh, auth } = target
    const [row] = await this.database.inTransaction
      .update(delivery)
      .set({ receiptHash })
      .from(target)
      .where(
        and(
          eq(delivery.id, alertId),
          isNull(delivery.sentAt),
          isNull(delivery.confirmedAt),
          isNotOver,
          eq(target.id, delivery.targetId),
          isNull(target.brokenAt),
        ),
      )
      .returning({
        to: { endpoint, p256dh, auth },
        deviceId: target.id,
        accountId: target.accountId,
        expiresAt: delivery.expiresAt,
        pharmacyId: delivery.pharmacyId,
        requestId: delivery.requestId,
        reservationId: delivery.reservationId,
        recallId: delivery.recallId,
        dueAt: delivery.dueAt,
      })
    if (!row) return undefined
    const { to, deviceId, accountId, expiresAt, ...concerned } = row
    return { to, deviceId, accountId, expiresAt, about: aboutOf(concerned) }
  }

  async markSent(alertId: string): Promise<void> {
    await this.database.inTransaction
      .update(delivery)
      .set({ sentAt: sql`now()`, failedAt: null, failure: null })
      .where(eq(delivery.id, alertId))
  }

  async markFailed(alertId: string, failure: string): Promise<void> {
    await this.database.inTransaction
      .update(delivery)
      // What the push service refused before stays known: that was a fault.
      .set({
        failedAt: sql`now()`,
        failure: failure === NOT_NEEDED ? sql`coalesce(${delivery.failure}, ${failure})` : failure,
      })
      .where(and(eq(delivery.id, alertId), isNull(delivery.sentAt)))
  }

  async confirm(receiptHash: string): Promise<void> {
    const db = this.database.inTransaction
    const isThis = eq(delivery.receiptHash, receiptHash)
    // The device first, as everybody else does. The other way round, two could wait for each other.
    await db
      .select({ id: target.id })
      .from(target)
      .where(inArray(target.id, db.select({ id: delivery.targetId }).from(delivery).where(isThis)))
      .for('update')
    const [confirmed] = await db
      .update(delivery)
      .set({ confirmedAt: sql`now()` })
      .where(and(isThis, isNull(delivery.confirmedAt), isNotOver))
      .returning({ targetId: delivery.targetId })
    if (!confirmed) return
    // Whatever the push service has said before: this browser does get alerts.
    await db
      .update(target)
      .set({ lastConfirmedAt: sql`now()`, brokenAt: null })
      .where(eq(target.id, confirmed.targetId))
  }
}
