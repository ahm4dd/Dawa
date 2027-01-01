import { Database } from '@dawa/database'
import { delivery, target } from '@dawa/database/notification'
import { Injectable } from '@nestjs/common'
import { and, desc, eq, sql } from 'drizzle-orm'

import type {
  AlertDeviceReader,
  AlertDeviceView,
} from '@/modules/notification/application/ports/alert-device-reader.js'

@Injectable()
export class DrizzleAlertDeviceReader implements AlertDeviceReader {
  constructor(private readonly database: Database) {}

  async list(accountId: string): Promise<AlertDeviceView[]> {
    return this.database.current
      .select({
        id: target.id,
        mark: sql<string>`encode(sha256(convert_to(${target.endpoint}, 'UTF8')), 'hex')`,
        device: target.device,
        createdAt: target.createdAt,
        lastConfirmedAt: target.lastConfirmedAt,
        isBroken: sql<boolean>`${target.brokenAt} IS NOT NULL`,
        test: sql<AlertDeviceView['test']>`CASE
          WHEN ${delivery.id} IS NULL THEN NULL
          WHEN ${delivery.confirmedAt} IS NOT NULL THEN 'arrived'
          WHEN ${delivery.failedAt} IS NOT NULL THEN 'failed'
          WHEN ${delivery.expiresAt} <= now() THEN 'silent'
          ELSE 'waiting' END`,
      })
      .from(target)
      .leftJoin(delivery, and(eq(delivery.targetId, target.id), eq(delivery.kind, 'TEST')))
      .where(eq(target.accountId, accountId))
      .orderBy(desc(target.createdAt), desc(target.id))
  }
}
