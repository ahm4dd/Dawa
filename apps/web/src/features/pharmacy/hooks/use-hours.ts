import { done, pharmacyHours } from '@dawa/contracts'
import { useMutation, useQuery } from '@tanstack/react-query'

import { useRefresh } from '@/features/pharmacy/hooks/use-pharmacy'
import { command, get } from '@/lib/api'

import type { ChangedHours } from '@dawa/contracts'

const path = (pharmacyId: string): string => `/v1/pharmacies/${pharmacyId}/hours`

/** As the owner has set them (FR-PHA-015, FR-PHA-016). When it is open is in the profile. */
export const useHours = (pharmacyId: string) =>
  useQuery({
    queryKey: ['pharmacy', pharmacyId, 'hours'],
    queryFn: async () => get(path(pharmacyId), pharmacyHours),
  })

export const useChangeHours = (pharmacyId: string) =>
  useMutation({
    mutationFn: async (change: ChangedHours) => command(path(pharmacyId), done, change),
    onSettled: useRefresh(pharmacyId),
  })
