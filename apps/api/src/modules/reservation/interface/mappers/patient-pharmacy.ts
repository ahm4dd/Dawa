import { toPharmacyDetails } from '@/modules/pharmacy/index.js'

import type { VisitedPharmacy } from '@/modules/reservation/application/queries/reservation-views.js'
import type { PatientPharmacy } from '@dawa/contracts'

/** While a pharmacy does not take part, its hours and its number stay out (INV-21). */
export function toPatientPharmacy(card: VisitedPharmacy): PatientPharmacy {
  const { openings, phone, ...who } = toPharmacyDetails(card)
  return { ...who, current: card.isActive ? { openings, phone } : null }
}
