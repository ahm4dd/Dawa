import { Database } from '@dawa/database'
import { product, recall } from '@dawa/database/catalogue'
import { Injectable } from '@nestjs/common'
import { and, desc, eq, getTableColumns, inArray, isNotNull, isNull, sql } from 'drizzle-orm'

import { CatalogueRepository } from '@/modules/catalogue/application/ports/catalogue.repository.js'
import { known } from '@/shared-kernel/known.js'

import type {
  RecallInForce,
  NewRecall,
  RecallRepository,
  StoredRecall,
} from '@/modules/catalogue/application/ports/recall.repository.js'

const ENDED_SHOWN = 50

@Injectable()
export class DrizzleRecalls implements RecallRepository {
  constructor(
    private readonly database: Database,
    private readonly catalogue: CatalogueRepository,
  ) {}

  async list(): Promise<StoredRecall[]> {
    const { recordedBy: _, endedBy: __, statusBefore: ___, ...shown } = getTableColumns(recall)
    const database = this.database.current
    const inForce = await database
      .select(shown)
      .from(recall)
      .where(isNull(recall.endedAt))
      .orderBy(desc(recall.recordedAt))
    const ended = await database
      .select(shown)
      .from(recall)
      .where(isNotNull(recall.endedAt))
      .orderBy(desc(recall.endedAt))
      .limit(ENDED_SHOWN)
    const rows = [...inForce, ...ended]
    const cards = await this.catalogue.cards(rows.map(({ productId }) => productId))
    return rows.map(({ productId, ...row }) => ({ ...row, medicine: known(cards, productId) }))
  }

  async lockMedicine(medicineId: string): Promise<boolean> {
    const rows = await this.database.inTransaction
      .select({ id: product.id })
      .from(product)
      .where(and(eq(product.id, medicineId), eq(product.controlled, false)))
      .for('no key update')
    return rows.length > 0
  }

  async record({ medicineId, by, at, ...notice }: NewRecall): Promise<string | undefined> {
    const [row] = await this.database.inTransaction
      .insert(recall)
      .values({ ...notice, productId: medicineId, recordedAt: at, recordedBy: by })
      .onConflictDoNothing()
      .returning({ id: recall.id })
    return row?.id
  }

  async holdStill(medicineIds: readonly string[]): Promise<RecallInForce[]> {
    const ids = [...new Set(medicineIds)]
    const db = this.database.inTransaction
    await db
      .select({ id: product.id })
      .from(product)
      .where(inArray(product.id, ids))
      .orderBy(product.id)
      .for('share')
    // In a statement after the lock, or a recall that was waited for would be missing.
    return db
      .select({
        id: recall.id,
        medicineId: recall.productId,
        isWhole: sql<boolean>`${recall.brand} IS NULL AND ${recall.batch} IS NULL`,
      })
      .from(recall)
      .where(and(inArray(recall.productId, ids), isNull(recall.endedAt)))
  }

  async medicineInForce(recallId: string): Promise<string | undefined> {
    const [row] = await this.database.current
      .select({ medicineId: recall.productId })
      .from(recall)
      .where(and(eq(recall.id, recallId), isNull(recall.endedAt)))
    return row?.medicineId
  }

  async medicineOf(recallId: string): Promise<string | undefined> {
    const [row] = await this.database.inTransaction
      .select({ medicineId: recall.productId })
      .from(recall)
      .where(eq(recall.id, recallId))
    return row?.medicineId
  }

  async end({ id, by, at }: Parameters<RecallRepository['end']>[0]): Promise<boolean> {
    const rows = await this.database.inTransaction
      .update(recall)
      .set({ endedAt: at, endedBy: by })
      .where(and(eq(recall.id, id), isNull(recall.endedAt)))
      .returning({ id: recall.id })
    return rows.length > 0
  }
}
