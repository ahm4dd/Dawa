import { Database, pharmacy, product } from '@dawa/database'
import { Injectable } from '@nestjs/common'

import { SAMPLE_MEDICINES, SAMPLE_PHARMACY_NUMBERS } from '@/modules/demo/domain/sample-data.js'

import type { DemoData } from '@/modules/demo/application/demo-data.js'

@Injectable()
export class DrizzleDemoData implements DemoData {
  constructor(private readonly database: Database) {}

  async addSamples(): Promise<void> {
    await this.database.transaction(async () => {
      const db = this.database.current
      await db
        .insert(product)
        .values(SAMPLE_MEDICINES.map((medicine, position) => ({ ...medicine, position })))
        .onConflictDoNothing()
      await db
        .insert(pharmacy)
        .values(SAMPLE_PHARMACY_NUMBERS.map((number) => ({ number })))
        .onConflictDoNothing()
    })
  }
}
