import { alertOverview, requestOverview } from '@dawa/contracts'
import { useQuery } from '@tanstack/react-query'

import { get } from '@/lib/api'

/** Nothing tells an administrator of a change, so an open page asks again. Not while it is hidden. */
const AGAIN = { refetchInterval: 60_000, refetchOnMount: 'always' } as const

export const useRequestOverview = () =>
  useQuery({
    queryKey: ['overview', 'requests'],
    queryFn: async () => get('/v1/overview/requests', requestOverview),
    ...AGAIN,
  })

export const useAlertOverview = () =>
  useQuery({
    queryKey: ['overview', 'alerts'],
    queryFn: async () => get('/v1/overview/alerts', alertOverview),
    ...AGAIN,
  })
