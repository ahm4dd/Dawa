import { Database } from '@dawa/database'
import { delivery, target } from '@dawa/database/notification'
import { Injectable } from '@nestjs/common'
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'

import type { Alerts, ReadyAlert } from '@/modules/notification/application/ports/alerts.js'

const isNotOver = sql`${delivery.expiresAt} > now()`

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
      .returning({ deviceId: target.id, endpoint, p256dh, auth, expiresAt: delivery.expiresAt })
    if (!row) return undefined
    const { deviceId, expiresAt, ...to } = row
    return { deviceId, to, expiresAt }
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
      .set({ failedAt: sql`now()`, failure })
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
