import { Injectable } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { asOperator } from '@/app/commands/as-operator.js'
import { LiveService } from '@/app/live/live.service.js'
import { PeopleService } from '@/modules/identity/index.js'
import { HoursRepository } from '@/modules/pharmacy/application/ports/hours.repository.js'
import { LicenceRepository } from '@/modules/pharmacy/application/ports/licence.repository.js'
import { OpenReservations } from '@/modules/pharmacy/application/ports/open-reservations.js'
import { PharmacyDirectory } from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import { assertNearDay, assertPeriods } from '@/modules/pharmacy/domain/hours.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Parameters } from '@/shared-kernel/parameters.js'
import { Transactions } from '@/shared-kernel/transactions.js'

import type { HoursChange, Schedule } from '@/modules/pharmacy/domain/hours.js'

export interface HoursView {
  readonly schedule: Schedule
  readonly isOpen: boolean
}

/**
 * Opening hours, holidays and night duty (FR-PHA-015 and 016). In the pilot, administrators enter
 * them with a command on the server (SRS F.2).
 */
@Injectable()
export class HoursService {
  constructor(
    private readonly hours: HoursRepository,
    private readonly pharmacies: LicenceRepository,
    private readonly directory: PharmacyDirectory,
    private readonly reservations: OpenReservations,
    private readonly people: PeopleService,
    private readonly transactions: Transactions,
    private readonly live: LiveService,
    private readonly context: ActingContext,
    private readonly parameters: Parameters,
  ) {}

  async show(number: number): Promise<HoursView> {
    return this.#view(await this.#find(number))
  }

  /**
   * A reservation that waits there goes on: closing for today does not end it (SRS §7.3.3). With
   * `store: false` everything is tried in the database and then undone.
   */
  async change(
    administrator: string,
    number: number,
    change: HoursChange,
    { store }: { store: boolean },
  ): Promise<HoursView & { readonly changed: boolean }> {
    const { periodsPerDay } = await this.parameters.current()
    assertPeriods(change.hours ?? [], periodsPerDay)
    if ('day' in change) assertPeriods(change.duty ?? [], periodsPerDay)
    return asOperator(this.context, this.transactions, store, async () => {
      // The record names this account and also says `operator`, because a command proves nothing.
      const changedBy = await this.people.findAdministrator(administrator)
      const pharmacyId = await this.#find(number)
      if ('day' in change) assertNearDay(await this.pharmacies.daysUntil(change.day))
      const changed = await this.hours.change(pharmacyId, change, changedBy)
      if (changed) {
        await this.reservations.tellPatients(pharmacyId)
        await this.live.publish([`pharmacy:${pharmacyId}`])
      }
      return { changed, ...(await this.#view(pharmacyId)) }
    })
  }

  async #view(pharmacyId: string): Promise<HoursView> {
    return {
      schedule: await this.hours.find(pharmacyId),
      isOpen: await this.directory.isOpen(pharmacyId),
    }
  }

  /** A pharmacy that waits for its check enters its hours before. One that has left has none. */
  async #find(number: number): Promise<string> {
    const found = await this.pharmacies.find(number)
    if (!found) throw new DomainError('not-found', `There is no pharmacy ${number}`)
    if (found.state === 'REJECTED' || found.state === 'DEACTIVATED') {
      throw new DomainError('wrong-state', 'This pharmacy does not come back')
    }
    return found.id
  }
}
