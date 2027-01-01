import {
  done,
  earlierRequests,
  pharmacyEndedReservationList,
  pharmacyProfile,
  pharmacyRequestList,
  pharmacyReservationList,
  pickup,
  requestNumbers,
  reservationNumbers,
} from '@dawa/contracts'
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import { mostUrgentFirst } from '@/features/pharmacy/lib/urgent'
import { command, get, post } from '@/lib/api'

import type { CounterReason } from '@/features/pharmacy/lib/reasons'
import type {
  DeclineBody,
  EarlierSearch,
  LineAnswer,
  OwnAnswer,
  PauseBody,
  PharmacyRequest,
  PharmacyReservation,
} from '@dawa/contracts'

const base = (pharmacyId: string): string => `/v1/pharmacies/${pharmacyId}`

/** One command answers for all medicines, so the first one says it for the others. */
export const isAnswered = ({ lines }: PharmacyRequest): boolean =>
  (lines[0]?.answer ?? null) !== null

/** Closed requests need no answer any more. */
export const isToAnswer = (request: PharmacyRequest): boolean =>
  !isAnswered(request) && !request.closed

/** What still has to be taken from the shelf. */
export const toSetAside = (reservations: readonly PharmacyReservation[]): PharmacyReservation[] =>
  mostUrgentFirst(
    reservations.filter(({ state }) => state === 'pending'),
    ({ endsAt }) => endsAt,
  )

export const useBoard = (pharmacyId: string) =>
  useQuery({
    queryKey: ['pharmacy', pharmacyId, 'requests'],
    queryFn: async () => get(`${base(pharmacyId)}/broadcasts`, pharmacyRequestList),
  })

/** What the server takes as a text, and how many it sends at once. Fewer are the last ones. */
const SHORTEST_SEARCH = 2
const EARLIER_AT_ONCE = 50

interface Earlier {
  readonly text: string
  readonly answer: OwnAnswer | 'all'
}

/**
 * Closed requests (FR-RSP-015). Not under 'pharmacy', so that news about a request of today does not
 * load all of them again.
 */
export const useEarlierRequests = (pharmacyId: string, { text, answer }: Earlier) => {
  const typed = text.trim()
  const search: EarlierSearch = {
    ...(typed.length >= SHORTEST_SEARCH && { text: typed }),
    ...(answer !== 'all' && { answer }),
  }
  return useInfiniteQuery({
    queryKey: ['pharmacy-earlier', pharmacyId, search],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) =>
      post(
        `${base(pharmacyId)}/broadcasts/search`,
        earlierRequests,
        { ...search, ...(pageParam !== undefined && { before: pageParam }) },
        {},
        signal,
      ),
    getNextPageParam: ({ requests }) =>
      requests.length < EARLIER_AT_ONCE ? undefined : requests.at(-1)?.id,
    placeholderData: keepPreviousData,
  })
}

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

const useRefresh = (pharmacyId: string) => {
  const client = useQueryClient()
  return async () => client.invalidateQueries({ queryKey: ['pharmacy', pharmacyId] })
}

export const useAnswer = (pharmacyId: string, requestId: string) =>
  useMutation({
    mutationFn: async (answers: LineAnswer[]) =>
      command(`${base(pharmacyId)}/broadcasts/${requestId}/responses`, done, { answers }),
    onSettled: useRefresh(pharmacyId),
  })

export const useChangeAnswer = (pharmacyId: string, requestId: string) =>
  useMutation({
    mutationFn: async (answer: LineAnswer) =>
      command(`${base(pharmacyId)}/broadcasts/${requestId}/responses/change`, done, answer),
    onSettled: useRefresh(pharmacyId),
  })

export const useDecline = (pharmacyId: string, reservationId: string) =>
  useMutation({
    mutationFn: async (reason: DeclineBody['reason']) =>
      command(`${base(pharmacyId)}/reservations/${reservationId}/decline`, done, { reason }),
    onSettled: useRefresh(pharmacyId),
  })

export const useCallOff = (pharmacyId: string, reservationId: string) =>
  useMutation({
    mutationFn: async (reason: DeclineBody['reason']) =>
      command(`${base(pharmacyId)}/reservations/${reservationId}/call-off`, done, { reason }),
    onSettled: useRefresh(pharmacyId),
  })

export const usePause = (pharmacyId: string) =>
  useMutation({
    mutationFn: async (minutes: PauseBody['minutes']) =>
      command(`${base(pharmacyId)}/pause`, done, { minutes }),
    onSettled: useRefresh(pharmacyId),
  })

export const useResume = (pharmacyId: string) =>
  useMutation({
    mutationFn: async () => command(`${base(pharmacyId)}/resume`, done),
    onSettled: useRefresh(pharmacyId),
  })

export const useSetAside = (pharmacyId: string, reservationId: string) =>
  useMutation({
    mutationFn: async () =>
      command(`${base(pharmacyId)}/reservations/${reservationId}/confirm`, done),
    onSettled: useRefresh(pharmacyId),
  })

export const useLookUp = (pharmacyId: string) =>
  useMutation({
    mutationFn: async (code: string) => post(`${base(pharmacyId)}/pickup-lookup`, pickup, { code }),
  })

export const useCollect = (pharmacyId: string) =>
  useMutation({
    mutationFn: async ({ reservationId, code }: { reservationId: string; code: string }) =>
      command(`${base(pharmacyId)}/reservations/${reservationId}/collect`, done, { code }),
    onSettled: useRefresh(pharmacyId),
  })

interface NotHandedOver {
  readonly reservationId: string
  readonly code: string
  readonly reason: CounterReason
}

/** The patient is there, and goes without the medicine. */
export const useNotHandedOver = (pharmacyId: string) =>
  useMutation({
    mutationFn: async ({ reservationId, code, reason }: NotHandedOver) => {
      const path = `${base(pharmacyId)}/reservations/${reservationId}`
      return reason === 'nothing'
        ? command(`${path}/leave`, done, { code })
        : command(`${path}/refuse`, done, { code, reason })
    },
    onSettled: useRefresh(pharmacyId),
  })
