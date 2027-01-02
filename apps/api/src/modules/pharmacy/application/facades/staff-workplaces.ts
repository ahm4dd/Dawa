import { Injectable } from '@nestjs/common'

import { PharmacyDirectory } from '@/modules/pharmacy/application/ports/pharmacy-directory.js'
import { StaffRepository } from '@/modules/pharmacy/application/ports/staff.repository.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { Workplace, Workplaces } from '@/modules/identity/index.js'
import type { Membership } from '@/shared-kernel/actor.js'

/** Answers what the identity module asks about pharmacies, which it does not know (SAD §7.2). */
@Injectable()
export class StaffWorkplaces implements Workplaces {
  constructor(
    private readonly staff: StaffRepository,
    private readonly directory: PharmacyDirectory,
  ) {}

  async of(accountId: string): Promise<Membership[]> {
    return this.staff.listWorkplaces(accountId)
  }

  async numbers(): Promise<ReadonlyMap<string, number>> {
    return new Map((await this.directory.list()).map(({ id, number }) => [id, number]))
  }

  async assertRoom({ pharmacyId, role }: Workplace): Promise<void> {
    const staff = await this.staff.lock(pharmacyId)
    if (!staff) throw new DomainError('not-found', 'No such pharmacy')
    staff.assertRoomFor(role)
  }

  async join(accountId: string, { pharmacyId, role }: Workplace): Promise<void> {
    await this.assertRoom({ pharmacyId, role })
    await this.staff.add({ accountId, pharmacyId }, role)
  }
}
