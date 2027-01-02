import { done, pharmacyRegistration } from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { command, get } from '@/lib/api'
import { confirmed } from '@/lib/passkey'

import type { DecidedPharmacy, PharmacyRegistration } from '@dawa/contracts'

/** What stands in its papers, and what this administrator can decide (FR-ADM-002). */
export const useRegistration = (pharmacyId: string) =>
  useQuery({
    queryKey: ['people', 'registration', pharmacyId],
    queryFn: async () => get(`/v1/pharmacies/${pharmacyId}/registration`, pharmacyRegistration),
  })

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
