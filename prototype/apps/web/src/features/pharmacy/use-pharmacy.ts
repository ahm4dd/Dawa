import {
  done,
  pharmacyEndedReservationList,
  pharmacyProfile,
  pharmacyRequestList,
  pharmacyReservationList,
  pickup,
} from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { get, post } from '@/lib/api'

import type { Answer, DeclineBody, PauseBody, PharmacyRequest } from '@dawa/contracts'

const base = (pharmacyId: string): string => `/v1/pharmacies/${pharmacyId}`

export const pharmacyStream = (pharmacyId: string): string => `/v1/streams/pharmacy/${pharmacyId}`

/** Closed requests need no answer any more. */
export const isToAnswer = ({ answer, closed }: PharmacyRequest): boolean =>
  answer === null && !closed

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

export const useEnded = (pharmacyId: string) =>
  useQuery({
    queryKey: ['pharmacy', pharmacyId, 'ended'],
    queryFn: async () =>
      get(`${base(pharmacyId)}/reservations/ended`, pharmacyEndedReservationList),
  })

export const useProfile = (pharmacyId: string) =>
  useQuery({
    queryKey: ['pharmacy', pharmacyId, 'profile'],
    queryFn: async () => get(`${base(pharmacyId)}/profile`, pharmacyProfile),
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

export const useChangeAnswer = (pharmacyId: string, requestId: string) =>
  useMutation({
    mutationFn: async (answer: Answer) =>
      post(`${base(pharmacyId)}/broadcasts/${requestId}/responses/change`, done, { answer }),
    onSettled: useRefresh(pharmacyId),
  })

export const useDecline = (pharmacyId: string, reservationId: string) =>
  useMutation({
    mutationFn: async (reason: DeclineBody['reason']) =>
      post(`${base(pharmacyId)}/reservations/${reservationId}/decline`, done, { reason }),
    onSettled: useRefresh(pharmacyId),
  })

export const usePause = (pharmacyId: string) =>
  useMutation({
    mutationFn: async (minutes: PauseBody['minutes']) =>
      post(`${base(pharmacyId)}/pause`, done, { minutes }),
    onSettled: useRefresh(pharmacyId),
  })

export const useResume = (pharmacyId: string) =>
  useMutation({
    mutationFn: async () => post(`${base(pharmacyId)}/resume`, done),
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
