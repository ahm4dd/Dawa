import { Database } from '@dawa/database'
import { pharmacy, pharmacyCard, pharmacyIsActive } from '@dawa/database/pharmacy'
import { Injectable } from '@nestjs/common'
import { and, asc, eq } from 'drizzle-orm'

import { isPaused } from '@/modules/pharmacy/domain/pause.js'

import { daysLeft } from './drizzle-licence.repository.js'

import type {
  KnownPharmacy,
  OwnPharmacy,
  PharmacyDirectory,
} from '@/modules/pharmacy/application/pharmacy-directory.js'
import type { Pause } from '@/modules/pharmacy/domain/pause.js'
import type { Member } from '@/shared-kernel/actor.js'

const { id, number, pausedAt, pausedUntil } = pharmacy

@Injectable()
export class DrizzlePharmacyDirectory implements PharmacyDirectory {
  constructor(private readonly database: Database) {}

  // For choosing a pharmacy. It does not say who is paused.
  async list(): Promise<KnownPharmacy[]> {
    return this.database.current.select({ id, number }).from(pharmacy).orderBy(asc(number))
  }

  async listAskable(now: Date): Promise<KnownPharmacy[]> {
    const rows = await this.database.current
      .select({ id, number, pausedAt, pausedUntil })
      .from(pharmacy)
      .where(pharmacyIsActive)
      .orderBy(asc(number))
      .for('share')
    return rows
      .filter((row) => !isPaused(row, now))
      .map((row) => ({ id: row.id, number: row.number }))
  }

  async lockActive(pharmacyId: string): Promise<boolean> {
    const found = await this.database.current
      .select({ id })
      .from(pharmacy)
      .where(and(eq(id, pharmacyId), pharmacyIsActive))
      .for('share')
    return found.length > 0
  }

  async find(pharmacyId: string): Promise<OwnPharmacy | undefined> {
    const [row] = await this.database.current
      .select({
        ...pharmacyCard,
        pausedAt,
        pausedUntil,
        standing: { state: pharmacy.state, reason: pharmacy.stateReason, daysLeft },
        licenceExpiresOn: pharmacy.licenceExpiresOn,
      })
      .from(pharmacy)
      .where(eq(id, pharmacyId))
    return row
  }

  async setPause({ pharmacyId, accountId }: Member, pause: Pause): Promise<boolean> {
    const changed = await this.database.current
      .update(pharmacy)
      .set({ ...pause, pausedBy: pause.pausedAt && accountId })
      .where(eq(id, pharmacyId))
      .returning({ id })
    return changed.length > 0
  }
}
