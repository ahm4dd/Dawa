import { Injectable } from '@nestjs/common'

import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { Member } from '@/shared-kernel/actor.js'

/** New requests come again, before the pause ends by itself. */
@Injectable()
export class ResumePharmacyHandler {
  constructor(
    private readonly pharmacies: PharmacyRepository,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
  ) {}

  /** Only the pharmacy itself hears about it. */
  async execute(member: Member): Promise<void> {
    await this.transactions.run(async () => {
      if (!(await this.pharmacies.setPause(member, { pausedAt: null, pausedUntil: null }))) {
        throw new DomainError('not-found', 'No such pharmacy')
      }
      await this.live.publish([`pharmacy:${member.pharmacyId}`])
    })
  }
}
