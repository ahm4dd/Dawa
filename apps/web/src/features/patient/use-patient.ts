import {
  created,
  done,
  foundMedicines,
  patientEndedReservationList,
  patientRequestList,
  patientReservationList,
} from '@dawa/contracts'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { get, post } from '@/lib/api'

import { demoPatientId } from './patient-id'

import type { Activity } from './happenings'
import type { AskBody, MedicineForm, ReserveBody } from '@dawa/contracts'

const patientId = demoPatientId()
const headers = { 'x-demo-patient': patientId }

export const patientTopic = `patient:${patientId}` as const

/** The last results stay until the next ones are there, so the list does not flicker. */
export const useMedicines = (text: string, form: MedicineForm | 'all') =>
  useQuery({
    queryKey: ['medicines', text, form],
    queryFn: async ({ signal }) => {
      const query = new URLSearchParams({ text, ...(form === 'all' ? {} : { form }) })
      return get(`/v1/medicines?${query}`, foundMedicines, undefined, signal)
    },
    placeholderData: keepPreviousData,
  })

/**
 * Newest first. Each request comes with its reservation, and with those that ended without
 * collection, so that no page shows one without the other.
 */
export const useOwnActivity = () =>
  useQuery({
    queryKey: ['patient', 'activity'],
    queryFn: async () => {
      const [requests, reservations, ended] = await Promise.all([
        get('/v1/requests', patientRequestList, headers),
        get('/v1/reservations', patientReservationList, headers),
        get('/v1/reservations/ended', patientEndedReservationList, headers),
      ])
      return requests.map((request): Activity => ({
        request,
        reservation: reservations.find(({ requestId }) => requestId === request.id),
        ended: ended.filter(({ requestId }) => requestId === request.id),
      }))
    },
  })

export const useAsk = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: AskBody) => post('/v1/requests', created, body, headers),
    onSettled: async () => client.invalidateQueries({ queryKey: ['patient'] }),
  })
}

export const useReserve = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: ReserveBody) => post('/v1/reservations', created, body, headers),
    onSettled: async () => client.invalidateQueries({ queryKey: ['patient'] }),
  })
}

const useChange = (path: string) => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => post(path, done, undefined, headers),
    onSettled: async () => client.invalidateQueries({ queryKey: ['patient'] }),
  })
}

export const useCancel = (reservationId: string) =>
  useChange(`/v1/reservations/${reservationId}/cancel`)

export const useClose = (requestId: string) => useChange(`/v1/requests/${requestId}/close`)
