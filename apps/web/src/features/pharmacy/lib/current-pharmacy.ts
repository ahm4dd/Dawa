import { createContext, use } from 'react'

import { isDemo } from '@/lib/demo-actor'
import { usePerson } from '@/lib/session'

import type { Capability, PharmacyRef } from '@dawa/contracts'

/** The pharmacy whose pages are open. */
export const CurrentPharmacy = createContext<PharmacyRef | null>(null)

export function useCurrentPharmacy(): PharmacyRef {
  const pharmacy = use(CurrentPharmacy)
  if (!pharmacy) throw new Error('Pharmacy pages need PharmacyApp around them')
  return pharmacy
}

/** Hides what the server would refuse here. The demo has no accounts to manage. */
export function useMay(capability: Capability): boolean {
  const { id } = useCurrentPharmacy()
  const here = usePerson().pharmacies.find((each) => each.id === id)
  if (isDemo() && capability === 'staff.manage') return false
  return here?.may.includes(capability) ?? false
}
