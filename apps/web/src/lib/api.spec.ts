import { done, KEY_HEADER } from '@dawa/contracts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { command } from './api'

type Reply = 'lost' | number
/** What the browser sent, while the network behaves like this. */
function network(...replies: Reply[]): { readonly keys: string[] } {
  const keys: string[] = []
  vi.stubGlobal(
    'fetch',
    async (_path: string, { headers }: { headers: Record<string, string> }) => {
      keys.push(headers[KEY_HEADER] ?? '')
      const reply = replies.shift() ?? 200
      if (reply === 'lost') throw new TypeError('Failed to fetch')
      const body = reply === 200 ? { done: true } : null
      return new Response(JSON.stringify(body), { status: reply })
    },
  )
  return { keys }
}
/** Without waiting for the pauses in between. */
async function send(path = '/v1/thing'): Promise<string> {
  const result = command(path, done).then(
    () => 'done',
    (error: Error) => error.message,
  )
  await vi.runAllTimersAsync()
  return result
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('NFR-REL-03 sends a lost command again, with the same key', async () => {
  const { keys } = network('lost', 'lost', 200)
  expect(await send()).toBe('done')
  expect(keys).toHaveLength(3)
  expect(new Set(keys).size).toBe(1)
  expect(keys[0]).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u)
})

it('keeps the key for the next touch, as long as nobody knows what happened', async () => {
  const { keys } = network('lost', 'lost', 'lost', 502, 200, 200)
  expect(await send()).toBe('offline')
  expect(await send()).toBe('unexpected')
  expect(await send('/v1/other')).toBe('done')
  expect(await send()).toBe('done')
  const [first, , , touchedAgain, other, last] = keys
  expect([touchedAgain, last]).toEqual([first, first])
  expect(other).not.toBe(first)
  // It was answered, so the next touch is a new wish.
  await send()
  expect(keys.at(-1)).not.toBe(first)
})
