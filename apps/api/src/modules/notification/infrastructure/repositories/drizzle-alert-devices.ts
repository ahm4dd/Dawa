import { Database } from '@dawa/database'
import { target } from '@dawa/database/notification'
import { Injectable } from '@nestjs/common'
import { and, count, eq, ne, sql } from 'drizzle-orm'

import type {
  AlertDevices,
  NewDevice,
} from '@/modules/notification/application/ports/alert-devices.js'

@Injectable()
export class DrizzleAlertDevices implements AlertDevices {
  constructor(private readonly database: Database) {}

  async countOthers(accountId: string, endpoint: string): Promise<number> {
    const [row] = await this.database.inTransaction
      .select({ devices: count() })
      .from(target)
      .where(and(eq(target.accountId, accountId), ne(target.endpoint, endpoint)))
    return row?.devices ?? 0
  }

  async save({ endpoint, accountId, ...device }: NewDevice): Promise<string> {
    const db = this.database.inTransaction
    // Not changed but deleted, so that nothing about the person before stays.
    await db
      .delete(target)
      .where(and(eq(target.endpoint, endpoint), ne(target.accountId, accountId)))
    const [row] = await db
      .insert(target)
      .values({ endpoint, accountId, ...device, createdAt: sql`clock_timestamp()` })
      .onConflictDoUpdate({
        target: target.endpoint,
        set: { ...device, accountId, brokenAt: null },
      })
      .returning({ id: target.id })
    if (!row) throw new Error('The device was not stored')
    return row.id
  }

  async isOwn(accountId: string, deviceId: string): Promise<boolean> {
    const rows = await this.database.inTransaction
      .select({ id: target.id })
      .from(target)
      .where(and(eq(target.id, deviceId), eq(target.accountId, accountId)))
      // Nobody removes it before its test is written down.
      .for('update')
    return rows.length > 0
  }

  async remove(accountId: string, deviceId: string): Promise<boolean> {
    const rows = await this.database.inTransaction
      .delete(target)
      .where(and(eq(target.id, deviceId), eq(target.accountId, accountId)))
      .returning({ id: target.id })
    return rows.length > 0
  }

  async markBroken(deviceId: string): Promise<void> {
    await this.database.inTransaction
      .update(target)
      .set({ brokenAt: sql`now()` })
      .where(eq(target.id, deviceId))
  }
}
