import { done, parameterChanges, parameterList } from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { command, get } from '@/lib/api'
import { confirmed } from '@/lib/passkey'

import type { ChangeParameterBody } from '@dawa/contracts'

const KEY = ['limits'] as const

export const useLimits = () =>
  useQuery({
    queryKey: [...KEY, 'now'],
    queryFn: async () => get('/v1/parameters', parameterList),
  })

export const useLimitChanges = () =>
  useQuery({
    queryKey: [...KEY, 'changes'],
    queryFn: async () => get('/v1/parameters/changes', parameterChanges),
  })

/** Asks for the passkey first if that was long ago (NFR-SEC-13). */
export function useChangeLimit() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: ChangeParameterBody) =>
      confirmed(async () => command('/v1/parameters/change', done, body)),
    onSettled: async () => client.invalidateQueries({ queryKey: KEY }),
  })
}
