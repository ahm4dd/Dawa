import { requestNumbers, reservationNumbers } from '@dawa/contracts'
import { useQuery } from '@tanstack/react-query'

import { get } from '@/lib/api'

const base = (pharmacyId: string): string => `/v1/pharmacies/${pharmacyId}`

/** Not under 'pharmacy': nobody watches them, so not every request has to count them again. */
export const useRequestNumbers = (pharmacyId: string) =>
  useQuery({
    queryKey: ['pharmacy-numbers', pharmacyId, 'requests'],
    queryFn: async () => get(`${base(pharmacyId)}/broadcasts/numbers`, requestNumbers),
    refetchOnMount: 'always',
  })

export const useReservationNumbers = (pharmacyId: string) =>
  useQuery({
    queryKey: ['pharmacy-numbers', pharmacyId, 'reservations'],
    queryFn: async () => get(`${base(pharmacyId)}/reservations/numbers`, reservationNumbers),
    refetchOnMount: 'always',
  })
