import { account, pharmacy, staffMembership } from '@dawa/database'
import { and, eq, isNull } from 'drizzle-orm'

import type { Actor } from '@/shared-kernel/actor.js'

/** Everything that says who a person is and where they work now. One row per pharmacy. */
export const actorColumns = {
  accountId: account.id,
  kind: account.kind,
  name: account.name,
  pharmacyId: staffMembership.pharmacyId,
  pharmacyNumber: pharmacy.number,
  role: staffMembership.role,
}
export const worksNow = and(
  eq(staffMembership.accountId, account.id),
  isNull(staffMembership.endedAt),
)
export const atPharmacy = eq(pharmacy.id, staffMembership.pharmacyId)

interface ActorRow {
  readonly accountId: string
  readonly kind: Actor['kind']
  readonly name: string | null
  readonly pharmacyId: string | null
  readonly pharmacyNumber: number | null
  readonly role: Actor['memberships'][number]['role'] | null
}

export function toActor(
  rows: readonly ActorRow[],
): Omit<Actor, 'sessionId' | 'confirmedAt'> | undefined {
  const [first] = rows
  if (!first) return undefined
  return {
    accountId: first.accountId,
    kind: first.kind,
    name: first.name,
    memberships: rows.flatMap(({ pharmacyId, pharmacyNumber, role }) =>
      pharmacyId && pharmacyNumber !== null && role ? [{ pharmacyId, pharmacyNumber, role }] : [],
    ),
  }
}
