import { done, pharmacyRequestList, pharmacyReservationList, pickup } from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { get, post } from '@/lib/api'

import type { Answer } from '@dawa/contracts'

const base = (pharmacyId: string): string => `/v1/pharmacies/${pharmacyId}`

export const pharmacyStream = (pharmacyId: string): string => `/v1/streams/pharmacy/${pharmacyId}`

export const useBoard = (pharmacyId: string) =>
  useQuery({
    queryKey: ['pharmacy', pharmacyId, 'requests'],
    queryFn: async () => get(`${base(pharmacyId)}/broadcasts`, pharmacyRequestList),
  })

export const useReservations = (pharmacyId: string) =>
  useQuery({
    queryKey: ['pharmacy', pharmacyId, 'reservations'],
    queryFn: async () => get(`${base(pharmacyId)}/reservations`, pharmacyReservationList),
  })

const useRefresh = (pharmacyId: string) => {
  const client = useQueryClient()
  return async () => client.invalidateQueries({ queryKey: ['pharmacy', pharmacyId] })
}

export const useAnswer = (pharmacyId: string, requestId: string) =>
  useMutation({
    mutationFn: async (answer: Answer) =>
      post(`${base(pharmacyId)}/broadcasts/${requestId}/responses`, done, { answer }),
    onSettled: useRefresh(pharmacyId),
  })

export const useSetAside = (pharmacyId: string, reservationId: string) =>
  useMutation({
    mutationFn: async () => post(`${base(pharmacyId)}/reservations/${reservationId}/confirm`, done),
    onSettled: useRefresh(pharmacyId),
  })

export const useLookUp = (pharmacyId: string) =>
  useMutation({
    mutationFn: async (code: string) => post(`${base(pharmacyId)}/pickup-lookup`, pickup, { code }),
  })

export const useCollect = (pharmacyId: string) =>
  useMutation({
    mutationFn: async ({ reservationId, code }: { reservationId: string; code: string }) =>
      post(`${base(pharmacyId)}/reservations/${reservationId}/collect`, done, { code }),
    onSettled: useRefresh(pharmacyId),
  })
