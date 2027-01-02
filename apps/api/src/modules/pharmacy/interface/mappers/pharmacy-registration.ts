import { participationOf } from '@/modules/pharmacy/domain/policies/licence.js'

import type { RegisteredPharmacy } from '@/modules/pharmacy/application/ports/pharmacy-reader.js'
import type { StateReason } from '@/modules/pharmacy/domain/policies/licence.js'
import type { PharmacyRegistration } from '@dawa/contracts'

const REASON_NAMES = {
  LICENCE_EXPIRED: 'licence-ended',
  LICENCE_PROBLEM: 'licence-problem',
  OWNER_REQUEST: 'owner-request',
  SAFETY: 'safety',
  OTHER: 'other',
} as const satisfies Record<StateReason, PharmacyRegistration['reason']>

export const toReason = (reason: StateReason | null): PharmacyRegistration['reason'] =>
  reason && REASON_NAMES[reason]

/** For administrators only: it names the pharmacist who answers for the pharmacy. */
export const toRegistration = (found: RegisteredPharmacy): PharmacyRegistration => ({
  id: found.id,
  number: found.number,
  name: found.name,
  participation: participationOf(found),
  reason: toReason(found.reason),
  address: { ckb: found.addressCkb, ar: found.addressAr, en: found.addressEn },
  phone: found.phone,
  licence: found.licence,
  papers: found.papers,
})
