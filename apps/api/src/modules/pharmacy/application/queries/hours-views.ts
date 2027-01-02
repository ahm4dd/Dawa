import { Injectable } from '@nestjs/common'

import { HoursRepository } from '@/modules/pharmacy/application/ports/hours.repository.js'
import { PharmacyDirectory } from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import { PharmacyReader } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import { assertMayComeBack } from '@/modules/pharmacy/domain/policies/licence.js'
import { DomainError } from '@/shared-kernel/domain-error.js'
import { Parameters } from '@/shared-kernel/parameters.js'

import type { Schedule } from '@/modules/pharmacy/domain/policies/hours.js'

export interface HoursView {
  readonly schedule: Schedule
  readonly isOpen: boolean
}

/** When a pharmacy is open, for administrators and its owner. */
@Injectable()
export class HoursViews {
  constructor(
    private readonly hours: HoursRepository,
    private readonly reader: PharmacyReader,
    private readonly directory: PharmacyDirectory,
    private readonly parameters: Parameters,
  ) {}

  async show(number: number): Promise<HoursView> {
    return this.of(await this.findPharmacy(number))
  }

  /** For its owner, with what one day may have (P-35). */
  async own(pharmacyId: string): Promise<Schedule & { readonly periodsPerDay: number }> {
    const { periodsPerDay } = await this.parameters.current()
    return { ...(await this.hours.find(pharmacyId)), periodsPerDay }
  }

  async of(pharmacyId: string): Promise<HoursView> {
    return {
      schedule: await this.hours.find(pharmacyId),
      isOpen: await this.directory.isOpen(pharmacyId),
    }
  }

  /** Its ID, if it may have hours at all. */
  async findPharmacy(number: number): Promise<string> {
    const found = await this.reader.find(number)
    if (!found) throw new DomainError('not-found', `There is no pharmacy ${number}`)
    assertMayComeBack(found)
    return found.id
  }
}
