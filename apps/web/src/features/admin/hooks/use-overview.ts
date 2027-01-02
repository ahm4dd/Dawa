import { alertOverview, requestOverview } from '@dawa/contracts'
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query'

import { get } from '@/lib/api'

/** Everything that the overview shows. Two of them belong to other pages as well. */
const SHOWN = [['overview'], ['people', 'pharmacies'], ['typed-names', 'waiting']]

/**
 * No clock asks again, only somebody who taps or comes back, or a connection that does. Each request
 * counts as activity, and an administrator who has gone away would never be signed out (NFR-SEC-10).
 */
export function useLookAgain() {
  const client = useQueryClient()
  const isLooking = useIsFetching({
    predicate: ({ queryKey }) =>
      SHOWN.some((key) => key.every((part, at) => queryKey[at] === part)),
  })
  return {
    isLooking: isLooking > 0,
    lookAgain: async () =>
      Promise.all(
        SHOWN.map(async (queryKey) => client.refetchQueries({ queryKey, type: 'active' })),
      ),
  }
}

export const useRequestOverview = () =>
  useQuery({
    queryKey: ['overview', 'requests'],
    queryFn: async () => get('/v1/overview/requests', requestOverview),
  })

export const useAlertOverview = () =>
  useQuery({
    queryKey: ['overview', 'alerts'],
    queryFn: async () => get('/v1/overview/alerts', alertOverview),
  })
