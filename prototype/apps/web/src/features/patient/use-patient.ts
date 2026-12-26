import { created, medicineList, patientRequestList, patientReservationList } from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { get, post } from '@/lib/api'

import { demoPatientId } from './patient-id'

import type { AskBody, ReserveBody } from '@dawa/contracts'

const patientId = demoPatientId()
const headers = { 'x-demo-patient': patientId }

export const patientStream = `/v1/streams/patient?patient=${patientId}`

export const useMedicines = () =>
  useQuery({
    queryKey: ['medicines'],
    queryFn: async () => get('/v1/medicines', medicineList),
  })

/** Newest first. Each request comes with its reservation, so that no page shows one without the other. */
export const useOwnActivity = () =>
  useQuery({
    queryKey: ['patient', 'activity'],
    queryFn: async () => {
      const [requests, reservations] = await Promise.all([
        get('/v1/requests', patientRequestList, headers),
        get('/v1/reservations', patientReservationList, headers),
      ])
      return requests.map((request) => ({
        request,
        reservation: reservations.find(({ requestId }) => requestId === request.id),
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
