import { DomainError } from '@/shared-kernel/domain-error.js'

import type { Actor, StaffRole } from '@/shared-kernel/actor.js'

/** Whom somebody wants to invite. */
export type Invitee =
  | { readonly kind: 'patient' }
  | { readonly kind: 'admin'; readonly name: string }
  | {
      readonly kind: 'staff'
      readonly name: string
      readonly role: StaffRole
      readonly pharmacyId: string
    }

/**
 * An administrator invites anybody. An owner invites colleagues for their own pharmacy, but no
 * second owner (INV-16). The routes check this too; here it holds for every way in.
 */
export function assertMayInvite(actor: Actor, invitee: Invitee): void {
  if (actor.kind === 'admin') return
  const isOwnStaff =
    invitee.kind === 'staff' &&
    invitee.role !== 'OWNER' &&
    actor.memberships.some(
      ({ pharmacyId, role }) => role === 'OWNER' && pharmacyId === invitee.pharmacyId,
    )
  if (!isOwnStaff) throw new DomainError('forbidden', 'This person cannot invite them')
}

/** Patients confirm it themselves (FR-ACC-009). */
export function assertOldEnough(kind: Invitee['kind'], isAdult: boolean): void {
  if (kind === 'patient' && !isAdult) {
    throw new DomainError('adults-only', 'Patients must be 18 or over')
  }
}
