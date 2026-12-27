import {
  done,
  invitationOffer,
  ownPasskeyList,
  passkeyOptions,
  signInPlaceList,
} from '@dawa/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { get, post } from '@/lib/api'
import { confirmed, createPasskey, provePerson } from '@/lib/passkey'
import { startAgain } from '@/lib/session'

import type { JoinBody } from '@dawa/contracts'

const ACCOUNT = '/v1/account'
const JOIN = '/v1/join'

export const useSignIn = () =>
  useMutation({
    mutationFn: async () => provePerson('/v1/session'),
    onSuccess: () => startAgain(),
  })

export const useOffer = () =>
  useMutation({
    mutationFn: async (code: string) => post(`${JOIN}/look-up`, invitationOffer, { code }),
  })

export const useJoin = () =>
  useMutation({
    mutationFn: async (body: Omit<JoinBody, 'passkey'>) => {
      const options = await post(`${JOIN}/options`, passkeyOptions, { code: body.code })
      return post(JOIN, done, { ...body, passkey: await createPasskey(options) })
    },
    onSuccess: () => startAgain(),
  })

export const usePlaces = () =>
  useQuery({
    queryKey: ['account', 'places'],
    queryFn: async () => get(`${ACCOUNT}/places`, signInPlaceList),
  })

export const usePasskeys = () =>
  useQuery({
    queryKey: ['account', 'passkeys'],
    queryFn: async () => get(`${ACCOUNT}/passkeys`, ownPasskeyList),
  })

const useRefresh = () => {
  const client = useQueryClient()
  return async () => client.invalidateQueries({ queryKey: ['account'] })
}

export const useEndPlace = () =>
  useMutation({
    mutationFn: async (id: string) => post(`${ACCOUNT}/places/${id}/end`, done),
    onSettled: useRefresh(),
  })

export const useAddPasskey = () =>
  useMutation({
    mutationFn: async () => {
      const options = await confirmed(async () =>
        post(`${ACCOUNT}/passkeys/options`, passkeyOptions),
      )
      return post(`${ACCOUNT}/passkeys`, done, await createPasskey(options))
    },
    onSettled: useRefresh(),
  })

export const useRemovePasskey = () =>
  useMutation({
    mutationFn: async (id: string) =>
      confirmed(async () => post(`${ACCOUNT}/passkeys/${id}/remove`, done)),
    onSettled: useRefresh(),
  })
