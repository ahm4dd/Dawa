import { Injectable } from '@nestjs/common'

import { HoursRepository } from '@/modules/pharmacy/application/ports/hours.repository.js'
import { OpenReservations } from '@/modules/pharmacy/application/ports/open-reservations.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { assertNearDay, assertPeriods } from '@/modules/pharmacy/domain/policies/hours.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { HoursChange } from '@/modules/pharmacy/domain/policies/hours.js'

/**
 * What a change of the hours does, whoever makes it (FR-PHA-015 and 016). Only inside a transaction.
 * A reservation that waits there goes on: closing for today does not end it (SRS §7.3.3).
 */
@Injectable()
export class HoursStep {
  constructor(
    private readonly hours: HoursRepository,
    private readonly reader: PharmacyReader,
    private readonly reservations: OpenReservations,
    private readonly live: LiveNews,
    private readonly parameters: Parameters,
  ) {}

  /** False if it was so already. */
  async change(pharmacyId: string, change: HoursChange, changedBy: string): Promise<boolean> {
    const { periodsPerDay } = await this.parameters.current()
    assertPeriods(change.hours ?? [], periodsPerDay)
    if ('day' in change) {
      assertPeriods(change.duty ?? [], periodsPerDay)
      assertNearDay(await this.reader.daysUntil(change.day))
    }
    if (!(await this.hours.change(pharmacyId, change, changedBy))) return false
    await this.reservations.tellPatients(pharmacyId)
    await this.live.publish([`pharmacy:${pharmacyId}`])
    return true
  }
}
