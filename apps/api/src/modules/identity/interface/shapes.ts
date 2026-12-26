import { allowedAt } from '@/app/access/permissions.js'

import type {
  InvitationView,
  MemberView,
} from '@/modules/identity/application/account.repository.js'
import type { Actor, StaffRole } from '@/shared-kernel/actor.js'
import type {
  InvitationOffer,
  OpenInvitation,
  Person,
  StaffRole as ShownRole,
  StaffMember,
} from '@dawa/contracts'

export const SHOWN_ROLE = {
  ASSISTANT: 'assistant',
  PHARMACIST: 'pharmacist',
  OWNER: 'owner',
} as const satisfies Record<StaffRole, ShownRole>
export const STORED_ROLE = {
  assistant: 'ASSISTANT',
  pharmacist: 'PHARMACIST',
  owner: 'OWNER',
} as const satisfies Record<ShownRole, StaffRole>

export const toPerson = (actor: Actor): Person => ({
  id: actor.accountId,
  kind: actor.kind,
  name: actor.name,
  may: allowedAt(actor),
  pharmacies: actor.memberships.map(({ pharmacyId, pharmacyNumber, role }) => ({
    id: pharmacyId,
    number: pharmacyNumber,
    role: SHOWN_ROLE[role],
    may: allowedAt(actor, pharmacyId),
  })),
})

export const toOffer = (invitation: InvitationView): InvitationOffer => ({
  kind: invitation.kind,
  newDevice: invitation.purpose === 'NEW_DEVICE',
  name: invitation.name,
  role: invitation.role && SHOWN_ROLE[invitation.role],
  pharmacyNumber: invitation.pharmacyNumber,
})

export const toOpenInvitation = (invitation: InvitationView): OpenInvitation => ({
  ...toOffer(invitation),
  id: invitation.id,
  issuedAt: invitation.issuedAt.toISOString(),
  expiresAt: invitation.expiresAt.toISOString(),
})

export const toStaffMember = (member: MemberView): StaffMember => ({
  accountId: member.accountId,
  name: member.name,
  role: SHOWN_ROLE[member.role],
  joinedAt: member.joinedAt.toISOString(),
})
