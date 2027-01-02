import type { Staff } from '@/modules/pharmacy/domain/policies/staff.js'
import type { Member, Membership, StaffRole } from '@/shared-kernel/actor.js'

/** Who works at which pharmacy. A person who leaves stays in the table, because answers stay. */
export abstract class StaffRepository {
  abstract load(pharmacyId: string): Promise<Staff>
  /** Nobody else changes this staff until the transaction ends. Undefined: no such pharmacy. */
  abstract lock(pharmacyId: string): Promise<Staff | undefined>
  abstract add(member: Member, role: StaffRole): Promise<void>
  abstract changeRole(member: Member, role: StaffRole): Promise<void>
  abstract end(member: Member): Promise<void>
  /** Who works at these pharmacies now. */
  abstract listMembers(pharmacyIds: readonly string[]): Promise<Member[]>
  /** Where the person works now, by the number of the pharmacy. */
  abstract listWorkplaces(accountId: string): Promise<Membership[]>
}
