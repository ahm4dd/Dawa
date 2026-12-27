import {
  created,
  done,
  foundMedicines,
  medicineDetails,
  patientEndedReservationList,
  patientRequestList,
  patientReservationList,
} from '@dawa/contracts'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { command, get } from '@/lib/api'

import type { Activity } from '@/features/patient/lib/request-state'
import type { AskBody, FoundMedicines, MedicineForm, ReserveBody } from '@dawa/contracts'

/** The last results stay until the next ones are there, so the list does not flicker. */
export const useMedicines = (text: string, form: MedicineForm | 'all') =>
  useQuery({
    queryKey: ['medicines', text, form],
    queryFn: async ({ signal }) => {
      const query = new URLSearchParams({ text, ...(form === 'all' ? {} : { form }) })
      return get(`/v1/medicines?${query}`, foundMedicines, signal)
    },
    placeholderData: keepPreviousData,
  })

/** One medicine with all its strengths and forms. */
export const useMedicine = (id: string) =>
  useQuery({
    queryKey: ['medicine', id],
    queryFn: async ({ signal }) => get(`/v1/medicines/${id}`, medicineDetails, signal),
  })

/** How much one can ask for. The page with the search has fetched this already. */
export const useLimits = (): Pick<FoundMedicines, 'mostPacks' | 'mostLines'> =>
  useMedicines('', 'all').data ?? { mostPacks: 1, mostLines: 1 }

/**
 * Newest first. Each request comes with its reservations, and with those that ended without
 * collection, so that no page shows one without the other.
 */
export const useOwnActivity = () =>
  useQuery({
    queryKey: ['patient', 'activity'],
    queryFn: async () => {
      const [requests, reservations, ended] = await Promise.all([
        get('/v1/requests', patientRequestList),
        get('/v1/reservations', patientReservationList),
        get('/v1/reservations/ended', patientEndedReservationList),
      ])
      return requests.map((request): Activity => ({
        request,
        reservations: reservations.filter(({ requestId }) => requestId === request.id),
        ended: ended.filter(({ requestId }) => requestId === request.id),
      }))
    },
  })

export const useAsk = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: AskBody) => command('/v1/requests', created, body),
    onSettled: async () => client.invalidateQueries({ queryKey: ['patient'] }),
  })
}

export const useReserve = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: ReserveBody) => command('/v1/reservations', created, body),
    onSettled: async () => client.invalidateQueries({ queryKey: ['patient'] }),
  })
}

const useChange = (path: string) => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => command(path, done),
    onSettled: async () => client.invalidateQueries({ queryKey: ['patient'] }),
  })
}

export const useCancel = (reservationId: string) =>
  useChange(`/v1/reservations/${reservationId}/cancel`)

export const useClose = (requestId: string) => useChange(`/v1/requests/${requestId}/close`)
