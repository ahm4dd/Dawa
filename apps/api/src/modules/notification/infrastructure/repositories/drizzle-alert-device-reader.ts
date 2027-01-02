import { Database } from '@dawa/database'
import { delivery, target } from '@dawa/database/notification'
import { Injectable } from '@nestjs/common'
import { and, desc, eq, sql } from 'drizzle-orm'

import { isWorking } from './drizzle-alert-reach.js'

import type {
  AlertDeviceReader,
  AlertDeviceView,
} from '@/modules/notification/application/ports/alert-device-reader.js'

@Injectable()
export class DrizzleAlertDeviceReader implements AlertDeviceReader {
  constructor(private readonly database: Database) {}

  async list(
    accountId: string,
    serverKey: string | null,
    hours: number,
  ): Promise<AlertDeviceView[]> {
    return this.database.current
      .select({
        id: target.id,
        mark: sql<string>`encode(sha256(convert_to(${target.endpoint}, 'UTF8')), 'hex')`,
        device: target.device,
        createdAt: target.createdAt,
        lastConfirmedAt: target.lastConfirmedAt,
        // With other keys than those of this server, the push service refuses every alert.
        isBroken: sql<boolean>`${target.brokenAt} IS NOT NULL
          OR ${target.serverKey} IS DISTINCT FROM ${serverKey}`,
        isProven: isWorking(serverKey, hours),
        test: sql<AlertDeviceView['test']>`CASE
          WHEN ${delivery.id} IS NULL THEN NULL
          WHEN ${delivery.confirmedAt} IS NOT NULL THEN 'arrived'
          WHEN ${delivery.expiresAt} <= now() THEN 'silent'
          WHEN ${delivery.failedAt} IS NOT NULL THEN 'failed'
          ELSE 'waiting' END`,
      })
      .from(target)
      .leftJoin(delivery, and(eq(delivery.targetId, target.id), eq(delivery.kind, 'TEST')))
      .where(eq(target.accountId, accountId))
      .orderBy(desc(target.createdAt), desc(target.id))
  }
}
