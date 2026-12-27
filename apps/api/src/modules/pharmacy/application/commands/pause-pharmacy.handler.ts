import { Injectable } from '@nestjs/common'

import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { minutesAfter } from '@/shared-kernel/deadlines.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Time } from '@/shared-kernel/time.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { Member } from '@/shared-kernel/actor.js'

/** No new requests for some minutes, or until resumed. Reservations still arrive (FR-PHA-022). */
@Injectable()
export class PausePharmacyHandler {
  constructor(
    private readonly pharmacies: PharmacyRepository,
    private readonly time: Time,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  /** Only the pharmacy itself hears about it. */
  async execute(member: Member, minutes: number | null): Promise<void> {
    const pausedAt = await this.time.now()
    const pausedUntil = minutes === null ? null : minutesAfter(pausedAt, minutes)
    await this.transactions.run(async () => {
      if (!(await this.pharmacies.setPause(member, { pausedAt, pausedUntil }))) {
        throw new DomainError('not-found', 'No such pharmacy')
      }
      await this.live.publish([`pharmacy:${member.pharmacyId}`])
    })
  }
}
