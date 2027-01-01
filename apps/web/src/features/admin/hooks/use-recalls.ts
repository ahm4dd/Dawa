import { done, recalls } from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { command, get } from '@/lib/api'
import { confirmed } from '@/lib/passkey'

import type { RecordRecallBody } from '@dawa/contracts'

const KEY = ['recalls'] as const

export const useRecalls = () =>
  useQuery({ queryKey: KEY, queryFn: async () => get('/v1/recalls', recalls) })

/** Both ask for the passkey first if that was long ago (NFR-SEC-13). */
function useChange<Input>(change: (input: Input) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (input: Input) => confirmed(async () => change(input)),
    onSettled: async () =>
      Promise.all(
        // A recall of all packs also takes the medicine out of the search, and its end brings it back.
        [KEY, ['medicines'], ['medicine']].map(async (queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      ),
  })
}

export const useRecordRecall = () =>
  useChange(async (recall: RecordRecallBody) => command('/v1/recalls', done, recall))

export const useEndRecall = () =>
  useChange(async (id: string) => command(`/v1/recalls/${id}/end`, done, {}))
