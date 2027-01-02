import { participationOf } from '@/modules/pharmacy/domain/policies/licence.js'

import type { AskedDecision } from '@/modules/pharmacy/application/commands/decision-step.js'
import type { NewPharmacy } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import type { RegistrationView } from '@/modules/pharmacy/application/queries/pharmacy-views.js'
import type { GivenReason, StateReason } from '@/modules/pharmacy/domain/policies/licence.js'
import type {
  DecidedPharmacy,
  PharmacyRegistration,
  NewPharmacy as WrittenPharmacy,
} from '@dawa/contracts'

const REASON_NAMES = {
  LICENCE_EXPIRED: 'licence-ended',
  LICENCE_PROBLEM: 'licence-problem',
  OWNER_REQUEST: 'owner-request',
  SAFETY: 'safety',
  OTHER: 'other',
} as const satisfies Record<StateReason, PharmacyRegistration['reason']>

export const toReason = (reason: StateReason | null): PharmacyRegistration['reason'] =>
  reason && REASON_NAMES[reason]

const GIVEN = {
  'licence-problem': 'LICENCE_PROBLEM',
  'owner-request': 'OWNER_REQUEST',
  'safety': 'SAFETY',
  'other': 'OTHER',
} as const satisfies Record<string, GivenReason>

export const toAskedDecision = (body: DecidedPharmacy): AskedDecision =>
  'reason' in body ? { to: body.to, reason: GIVEN[body.reason] } : body

/** Without opening hours: wrong ones would send patients to a closed door. Its owner knows them. */
export const toNewPharmacy = ({ address, ...written }: WrittenPharmacy): NewPharmacy => ({
  ...written,
  addressCkb: address.ckb,
  addressAr: address.ar,
  addressEn: address.en,
  hours: null,
})

/** For administrators only: it names the pharmacist who answers for the pharmacy. */
export const toRegistration = ({
  found,
  may,
  decidedBy,
  isLicenceOver,
  sameName,
  version,
}: RegistrationView): PharmacyRegistration => ({
  id: found.id,
  number: found.number,
  name: found.name,
  participation: participationOf(found),
  reason: toReason(found.reason),
  address: { ckb: found.addressCkb, ar: found.addressAr, en: found.addressEn },
  phone: found.phone,
  licence: found.licence,
  papers: found.papers,
  may: [...may],
  decidedBy,
  isLicenceOver,
  hasHours: found.hasHours,
  sameName: [...sameName],
  version,
})
