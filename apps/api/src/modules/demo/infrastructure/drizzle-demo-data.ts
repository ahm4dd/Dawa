import { Database, pharmacy, product, request, reservation } from '@dawa/database'
import { Injectable } from '@nestjs/common'
import { sql } from 'drizzle-orm'

import { SAMPLE_MEDICINES, SAMPLE_PHARMACIES } from '@/modules/demo/domain/sample-data.js'

import type { DemoData } from '@/modules/demo/application/demo-data.js'

@Injectable()
export class DrizzleDemoData implements DemoData {
  constructor(private readonly database: Database) {}

  async addSamples(): Promise<void> {
    const db = this.database.current
    await db
      .insert(product)
      .values(SAMPLE_MEDICINES.map((medicine, position) => ({ ...medicine, position })))
      .onConflictDoUpdate({
        target: [product.name, product.strength, product.form],
        set: { searchCkb: sql`excluded.search_ckb`, searchAr: sql`excluded.search_ar` },
      })
    await db
      .insert(pharmacy)
      .values([...SAMPLE_PHARMACIES])
      .onConflictDoUpdate({
        target: pharmacy.number,
        set: {
          addressCkb: sql`excluded.address_ckb`,
          addressAr: sql`excluded.address_ar`,
          addressEn: sql`excluded.address_en`,
          opensAt: sql`excluded.opens_at`,
          closesAt: sql`excluded.closes_at`,
          phone: sql`excluded.phone`,
        },
      })
  }

  async deleteActivity(): Promise<void> {
    const db = this.database.current
    await db.execute(sql`TRUNCATE ${request}, ${reservation} CASCADE`)
    await db.update(pharmacy).set({ pausedAt: null, pausedUntil: null })
  }
}
