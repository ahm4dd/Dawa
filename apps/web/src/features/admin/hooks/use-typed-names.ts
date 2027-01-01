import { blockedNames, done, typedNamesToCheck } from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { command, get } from '@/lib/api'
import { confirmed } from '@/lib/passkey'

/** Both lists. A name that is blocked leaves the first one, and comes back when it is allowed. */
const KEY = ['typed-names'] as const

export const useTypedNames = () =>
  useQuery({
    queryKey: [...KEY, 'waiting'],
    queryFn: async () => get('/v1/typed-names', typedNamesToCheck),
  })

export const useBlockedNames = () =>
  useQuery({
    queryKey: [...KEY, 'blocked'],
    queryFn: async () => get('/v1/blocked-names', blockedNames),
  })

function useChange(change: (text: string) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: change,
    onSettled: async () => client.invalidateQueries({ queryKey: KEY }),
  })
}

export const useCheckName = () =>
  useChange(async (key) => command('/v1/typed-names/check', done, { key }))

/** These two ask for the passkey first if that was long ago (NFR-SEC-13). */
export const useBlockName = () =>
  useChange(async (name) =>
    confirmed(async () => command('/v1/blocked-names/block', done, { name })),
  )

export const useAllowName = () =>
  useChange(async (key) => confirmed(async () => command('/v1/blocked-names/allow', done, { key })))
