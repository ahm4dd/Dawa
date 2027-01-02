import { created, done, pharmacyRegistration, registeredPharmacyList } from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { ApiError, command, get } from '@/lib/api'
import { confirmed } from '@/lib/passkey'

import type { DecidedPharmacy, NewPharmacy, PharmacyRegistration } from '@dawa/contracts'

/** What stands in its papers, and what this administrator can decide (FR-ADM-002). */
export const useRegistration = (pharmacyId: string) =>
  useQuery({
    queryKey: ['people', 'registration', pharmacyId],
    queryFn: async () => get(`/v1/pharmacies/${pharmacyId}/registration`, pharmacyRegistration),
  })

/** Returns the number that everybody calls it by, if the list can be read. Asks for the passkey first (NFR-SEC-13). */
export function useRegister() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (pharmacy: NewPharmacy): Promise<number | undefined> => {
      const { id } = await confirmed(async () => command('/v1/pharmacies', created, pharmacy))
      try {
        const all = await client.fetchQuery({
          queryKey: ['people', 'pharmacies'],
          queryFn: async () => get('/v1/pharmacies', registeredPharmacyList),
        })
        return all.find((each) => each.id === id)?.number
      } catch {
        // It is registered. Whoever reads an error here would do it again.
        return undefined
      }
    },
  })
}

/**
 * Somebody else has changed the pharmacy since the question came up. Then only a new question helps,
 * so the button does nothing any more.
 */
export const isOutOfDate = (error: Error | null): boolean =>
  error instanceof ApiError && error.code === 'wrong-state'

/** Asks for the passkey first if that was long ago (NFR-SEC-13). */
export function useDecision({ id, version }: PharmacyRegistration) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (decision: DecidedPharmacy) =>
      confirmed(async () => command(`/v1/pharmacies/${id}/decision`, done, { version, decision })),
    // Also after a refusal: then somebody else has decided, and the page has to show it.
    onSettled: async () =>
      Promise.all(
        ['registration', 'pharmacies'].map(async (part) =>
          client.invalidateQueries({ queryKey: ['people', part] }),
        ),
      ),
  })
}
