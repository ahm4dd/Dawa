import { Injectable } from '@nestjs/common'

import { PharmacyDirectory } from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import { StaffRepository } from '@/modules/pharmacy/application/ports/staff.repository.js'
import { Time } from '@/shared-kernel/time.js'

/** What the notification module needs to know before it alerts somebody. It changes nothing. */
@Injectable()
export class PharmacyAlerts {
  constructor(
    private readonly staff: StaffRepository,
    private readonly directory: PharmacyDirectory,
    private readonly time: Time,
  ) {}

  /** The accounts of everybody who works there now. */
  async staffOf(pharmacyId: string): Promise<string[]> {
    const { members } = await this.staff.load(pharmacyId)
    return members.map(({ accountId }) => accountId)
  }

  /** The number of the pharmacy. Undefined if this person does not work there (FR-PHA-032). */
  async numberFor(accountId: string, pharmacyId: string): Promise<number | undefined> {
    const workplaces = await this.staff.listWorkplaces(accountId)
    return workplaces.find((each) => each.pharmacyId === pharmacyId)?.pharmacyNumber
  }

  /** It takes part, is open and is not paused (FR-NOT-032). */
  async takesRequests(pharmacyId: string): Promise<boolean> {
    return this.directory.isAskable(pharmacyId, await this.time.now())
  }
}
