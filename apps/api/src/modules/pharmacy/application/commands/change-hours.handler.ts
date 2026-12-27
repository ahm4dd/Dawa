import { Injectable } from '@nestjs/common'

import { PeopleService } from '@/modules/identity/index.js'
import { HoursRepository } from '@/modules/pharmacy/application/ports/hours.repository.js'
import { OpenReservations } from '@/modules/pharmacy/application/ports/open-reservations.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { HoursViews } from '@/modules/pharmacy/application/queries/hours-views.js'
import { assertNearDay, assertPeriods } from '@/modules/pharmacy/domain/policies/hours.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'
import { asOperator } from '@/shared-kernel/as-operator.js'
import { LiveNews } from '@/shared-kernel/live-news.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { HoursView } from '@/modules/pharmacy/application/queries/hours-views.js'
import type { HoursChange } from '@/modules/pharmacy/domain/policies/hours.js'

/**
 * Opening hours, holidays and night duty (FR-PHA-015 and 016). In the pilot, administrators enter
 * them with a command on the server (SRS F.2). A reservation that waits there goes on: closing for
 * today does not end it (SRS §7.3.3).
 */
@Injectable()
export class ChangeHoursHandler {
  constructor(
    private readonly hours: HoursRepository,
    private readonly views: HoursViews,
    private readonly reader: PharmacyReader,
    private readonly reservations: OpenReservations,
    private readonly people: PeopleService,
    private readonly transactions: Transactions,
    private readonly live: LiveNews,
    private readonly acting: ActingAs,
    private readonly parameters: Parameters,
  ) {}

  /** With `store: false` everything is tried in the database and then undone. */
  async execute(
    administrator: string,
    number: number,
    change: HoursChange,
    { store }: { store: boolean },
  ): Promise<HoursView & { readonly changed: boolean }> {
    const { periodsPerDay } = await this.parameters.current()
    assertPeriods(change.hours ?? [], periodsPerDay)
    if ('day' in change) assertPeriods(change.duty ?? [], periodsPerDay)
    return asOperator(this.acting, this.transactions, store, async () => {
      // The record names this account and also says `operator`, because a command proves nothing.
      const changedBy = await this.people.findAdministrator(administrator)
      const pharmacyId = await this.views.findPharmacy(number)
      if ('day' in change) assertNearDay(await this.reader.daysUntil(change.day))
      const changed = await this.hours.change(pharmacyId, change, changedBy)
      if (changed) {
        await this.reservations.tellPatients(pharmacyId)
        await this.live.publish([`pharmacy:${pharmacyId}`])
      }
      return { changed, ...(await this.views.of(pharmacyId)) }
    })
  }
}
