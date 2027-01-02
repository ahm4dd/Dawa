import { Injectable } from '@nestjs/common'

import { PeopleService } from '@/modules/identity/index.js'
import { HoursStep } from '@/modules/pharmacy/application/commands/hours-step.js'
import { HoursViews } from '@/modules/pharmacy/application/queries/hours-views.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { asOperator } from '@/shared-kernel/as-operator.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { HoursView } from '@/modules/pharmacy/application/queries/hours-views.js'
import type { HoursChange } from '@/modules/pharmacy/domain/policies/hours.js'

/** The same as `ChangeOwnHoursHandler`, for administrators with a command on the server (SRS F.2). */
@Injectable()
export class ChangeHoursHandler {
  constructor(
    private readonly step: HoursStep,
    private readonly views: HoursViews,
    private readonly people: PeopleService,
    private readonly transactions: Transactions,
    private readonly acting: ActingAs,
  ) {}

  /** With `store: false` everything is tried in the database and then undone. */
  async execute(
    administrator: string,
    number: number,
    change: HoursChange,
    { store }: { store: boolean },
  ): Promise<HoursView & { readonly changed: boolean }> {
    return asOperator(this.acting, this.transactions, store, async () => {
      // The record names this account and also says `operator`, because a command proves nothing.
      const changedBy = await this.people.findAdministrator(administrator)
      const pharmacyId = await this.views.findPharmacy(number)
      const changed = await this.step.change(pharmacyId, change, changedBy)
      return { changed, ...(await this.views.of(pharmacyId)) }
    })
  }
}
