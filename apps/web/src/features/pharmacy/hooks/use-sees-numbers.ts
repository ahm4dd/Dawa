import { usePerson } from '@/lib/session'

import { useProfile } from './use-pharmacy'

/**
 * Whether this person sees the numbers of the pharmacy. The server refuses them otherwise. Undefined
 * while nobody knows whether the study still runs (CR-39).
 */
export function useSeesNumbers(pharmacyId: string): boolean | undefined {
  const { data } = useProfile(pharmacyId)
  const here = usePerson().pharmacies.find(({ id }) => id === pharmacyId)
  if (!here?.may.includes('metrics.view')) return false
  return data?.showsNumbers
}
