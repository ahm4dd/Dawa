import {
  collectedRecalls,
  created,
  done,
  medicineDetails,
  patientEndedReservationList,
  patientPharmacyList,
  patientRequestList,
  patientReservationList,
} from '@dawa/contracts'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import { withOlder } from '@/features/patient/lib/earlier'
import { useMedicines } from '@/hooks/use-medicines'
import { ApiError, command, get } from '@/lib/api'

import type { Activity } from '@/features/patient/lib/request-state'
import type { AskBody, FoundMedicines, RequestLine, ReserveInput } from '@dawa/contracts'

/** How much one can ask for. The page with the search has fetched this already. */
export const useLimits = (): Pick<FoundMedicines, 'mostPacks' | 'mostLines'> =>
  useMedicines('', 'all').data ?? { mostPacks: 1, mostLines: 1 }

/**
 * Newest first. Each request comes with its reservations, and with those that ended without
 * collection, so that no page shows one without the other.
 */
const loadActivity = async (before?: string): Promise<Activity[]> => {
  const part = before === undefined ? '' : `?before=${before}`
  const [requests, reservations, ended] = await Promise.all([
    get(`/v1/requests${part}`, patientRequestList),
    get(`/v1/reservations${part}`, patientReservationList),
    get(`/v1/reservations/ended${part}`, patientEndedReservationList),
  ])
  return requests.map((request) => ({
    request,
    reservations: reservations.filter(({ requestId }) => requestId === request.id),
    ended: ended.filter(({ requestId }) => requestId === request.id),
  }))
}

export const useOwnActivity = () =>
  useQuery({ queryKey: ['patient', 'activity'], queryFn: async () => loadActivity() })

/** Where the patient has reserved in the last `P-18a` days, the latest one first. */
export const usePharmacies = () =>
  useQuery({
    queryKey: ['patient', 'pharmacies'],
    queryFn: async () => get('/v1/reservations/pharmacies', patientPharmacyList),
  })

/** Medicines that the patient has collected, and that were recalled since (FR-ADM-044). */
export const useCollectedRecalls = () =>
  useQuery({
    queryKey: ['patient', 'recalls'],
    queryFn: async () => get('/v1/reservations/recalled', collectedRecalls),
  })

/** The server sends at most so many older requests at once. Fewer are the last ones. */
const OLDER_AT_ONCE = 50

/**
 * Everything of the last `P-18a` days (FR-ACC-020): what `useOwnActivity` knows, and then all that is
 * older, part by part. Only asked for where somebody looks for it, and only once: it is not under
 * 'patient', so news about a request of today does not load months again.
 */
export const useAllActivity = ({ isWanted }: { readonly isWanted: boolean }) => {
  const live = useOwnActivity()
  // From the newest on, and again after a new request: one that leaves the first list is then here.
  const newest = live.data?.[0]?.request.id
  const older = useInfiniteQuery({
    queryKey: ['earlier', newest],
    enabled: isWanted && newest !== undefined,
    staleTime: 'static',
    initialPageParam: newest,
    queryFn: async ({ pageParam }) => loadActivity(pageParam),
    getNextPageParam: (last) => (last.length < OLDER_AT_ONCE ? undefined : last.at(-1)?.request.id),
  })
  const { hasNextPage, isFetching, isError, fetchNextPage } = older
  useEffect(() => {
    if (isWanted && hasNextPage && !isFetching && !isError) void fetchNextPage()
  }, [isWanted, hasNextPage, isFetching, isError, fetchNextPage])
  return {
    all: withOlder(live.data ?? [], older.data?.pages.flat() ?? []),
    error: live.error ?? older.error,
    // Nothing is missing any more. After a failed reload there is data, but a new one may be missing.
    isComplete: live.isSuccess && (newest === undefined || (older.isSuccess && !hasNextPage)),
    tryAgain: async () => {
      // The older ones begin with the newest of the first list, so that one comes first.
      if (live.isError) return live.refetch()
      return older.data ? fetchNextPage() : older.refetch()
    },
  }
}

export const useAsk = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: AskBody) => command('/v1/requests', created, body),
    onSettled: async () => client.invalidateQueries({ queryKey: ['patient'] }),
  })
}

async function isOffered(id: string): Promise<boolean> {
  try {
    const { lines } = await get(`/v1/medicines/${id}`, medicineDetails)
    return lines.some((line) => line.id === id)
  } catch (error) {
    // The same answer for one that is gone and one that nobody may ask for (INV-09).
    if (error instanceof ApiError && error.code === 'not-found') return false
    throw error
  }
}

/** Which medicines of an earlier request can still be asked for (FR-REQ-015). */
export const useStillOffered = () =>
  useMutation({
    mutationFn: async (lines: readonly RequestLine[]): Promise<ReadonlySet<string>> => {
      const ids = lines.flatMap(({ medicine }) => (medicine ? [medicine.id] : []))
      const offered = await Promise.all(ids.map(async (id) => isOffered(id)))
      return new Set(ids.filter((_, index) => offered[index]))
    },
  })

export const useReserve = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: ReserveInput) => command('/v1/reservations', created, body),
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
