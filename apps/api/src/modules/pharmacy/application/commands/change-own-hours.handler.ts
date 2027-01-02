import { Injectable } from '@nestjs/common'

import { HoursStep } from '@/modules/pharmacy/application/commands/hours-step.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { assertMayComeBack } from '@/modules/pharmacy/domain/policies/licence.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { HoursChange } from '@/modules/pharmacy/domain/policies/hours.js'
import type { Member } from '@/shared-kernel/actor.js'

/** Opening hours, holidays and night duty, by the owner (FR-PHA-015 and 016). */
@Injectable()
export class ChangeOwnHoursHandler {
  constructor(
    private readonly reader: PharmacyReader,
    private readonly step: HoursStep,
    private readonly transactions: Transactions,
  ) {}

  async execute({ pharmacyId, accountId }: Member, change: HoursChange): Promise<void> {
    await this.transactions.run(async () => {
      const found = await this.reader.findOwn(pharmacyId)
      if (!found) throw new DomainError('not-found', 'No such pharmacy')
      assertMayComeBack(found.standing)
      await this.step.change(pharmacyId, change, accountId)
    })
  }
}
