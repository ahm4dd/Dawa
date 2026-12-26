import { done, signedIn } from '@dawa/contracts'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useLocation } from '@tanstack/react-router'
import { createContext, use } from 'react'

import { get, post } from './api'
import { demoActor, isDemo, setDemo } from './demo-actor'

import type { Person, SignedIn } from '@dawa/contracts'

const SESSION = '/v1/session'
export const SESSION_KEY = ['session']

/** The first question of every page: who is here, and is this the demo? */
export const useSession = () => {
  const { pathname } = useLocation()
  // In the demo a person is only an address, so another page can be another person.
  const actor = demoActor(pathname)
  return useQuery({
    queryKey: [...SESSION_KEY, isDemo() ? actor : 'me'],
    queryFn: async (): Promise<SignedIn> => {
      const session = await get(SESSION, signedIn)
      const isNews = session.demo !== isDemo()
      setDemo(session.demo)
      // Only now the page knows that it has to say who it is.
      return isNews && session.demo && actor ? get(SESSION, signedIn) : session
    },
    // A page that was opened before the server started goes on by itself.
    refetchInterval: ({ state }) => (state.data ? false : 2000),
  })
}

export const CurrentPerson = createContext<Person | null>(null)

/** For pages that exist only for somebody who is signed in. */
export function usePerson(): Person {
  const person = use(CurrentPerson)
  if (!person) throw new Error('This page needs somebody who is signed in')
  return person
}

/** Where the pages of a person begin. */
export function homeOf({ kind, pharmacies }: Person): string {
  if (kind === 'patient') return '/patient/find'
  if (kind === 'admin') return '/admin/people'
  const [first] = pharmacies
  return first ? `/pharmacy/${first.number}/requests` : '/'
}

const others = 'BroadcastChannel' in globalThis ? new BroadcastChannel('dawa.session') : undefined

/**
 * Loads everything again, here and in the other tabs, after somebody signed in or out. So nothing
 * of the one person is left for the next one.
 */
export function startAgain(path = '/'): void {
  // A channel has only one origin, unlike a window.
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  others?.postMessage('changed')
  location.replace(path)
}

export const followOtherTabs = (): void =>
  others?.addEventListener('message', () => location.replace('/'))

export const useSignOut = (path: '/end' | '/end-everywhere') =>
  useMutation({
    mutationFn: async () => post(`${SESSION}${path}`, done),
    onSuccess: () => startAgain(),
  })
