import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { afterEach, expect, it } from 'vitest'

import { askAgain } from './ask-again'

const KEY = ['requests']
const client = new QueryClient()
let close = (): void => {}
afterEach(() => {
  close()
  client.clear()
})

/** A page that shows what is stored. The server reads it at once, and its answers come when told. */
function openPage() {
  const server = { stored: 'asked', asked: 0 }
  const onTheWay: (() => void)[] = []
  const observer = new QueryObserver(client, {
    queryKey: KEY,
    queryFn: async () => {
      server.asked += 1
      const { stored } = server
      const { promise, resolve } = Promise.withResolvers<string>()
      onTheWay.push(() => resolve(stored))
      return promise
    },
  })
  close = observer.subscribe(() => {})
  const answer = async (): Promise<void> => {
    await expect.poll(() => onTheWay.length).toBeGreaterThan(0)
    onTheWay.shift()?.()
  }
  return { server, answer }
}

it('NFR-PERF-02 news during the first question is not lost', async () => {
  const { server, answer } = openPage()
  await expect.poll(() => server.asked).toBe(1)
  server.stored = 'offered'
  const done = askAgain(client)
  await answer()
  await answer()
  await done
  expect(client.getQueryData(KEY)).toBe('offered')
  expect(server.asked).toBe(2)
})

it('asks only once more when there is an answer already', async () => {
  const { server, answer } = openPage()
  await answer()
  await expect.poll(() => client.getQueryData(KEY)).toBe('asked')
  server.stored = 'offered'
  const done = askAgain(client)
  await answer()
  await done
  expect(client.getQueryData(KEY)).toBe('offered')
  expect(server.asked).toBe(2)
})
