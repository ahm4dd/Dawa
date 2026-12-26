import { createContext, use } from 'react'

import type { PharmacyRef } from '@dawa/contracts'

/** The pharmacy whose pages are open. */
export const CurrentPharmacy = createContext<PharmacyRef | null>(null)

export function useCurrentPharmacy(): PharmacyRef {
  const pharmacy = use(CurrentPharmacy)
  if (!pharmacy) throw new Error('Pharmacy pages need PharmacyApp around them')
  return pharmacy
}
