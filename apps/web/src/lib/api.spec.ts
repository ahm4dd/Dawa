import { done, KEY_HEADER } from '@dawa/contracts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { command } from './api'

type Reply = 'lost' | number | string
/** What the browser sent, while the network behaves like this. */
function network(...replies: Reply[]): { readonly keys: string[] } {
  const keys: string[] = []
  vi.stubGlobal(
    'fetch',
    async (_path: string, { headers }: { headers: Record<string, string> }) => {
      keys.push(headers[KEY_HEADER] ?? '')
      const reply = replies.shift() ?? 200
      if (reply === 'lost') throw new TypeError('Failed to fetch')
      if (typeof reply === 'string') {
        const said = { type: '', title: '', status: 400, code: reply, instance: '' }
        return new Response(JSON.stringify(said), { status: 400 })
      }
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
  expect([await send(), await send(), await send()]).toEqual(['offline', 'unexpected', 'done'])
  expect(new Set(keys).size).toBe(1)
  // It was answered, so the next touch is a new wish.
  await send()
  expect(keys.at(-1)).not.toBe(keys[0])
})

it('does not mistake a new wish for the old one', async () => {
  const { keys } = network('lost', 'lost', 'lost', 200, 200, 'lost', 'lost', 'lost', 200)
  // Pause, resume, pause: the last one is not a repeat of the first.
  await send('/pause')
  await send('/resume')
  await send('/pause')
  expect(new Set(keys).size).toBe(3)
  // Pause, and an hour later pause again.
  await send('/pause')
  const lost = keys.at(-1)
  vi.advanceTimersByTime(60 * 60_000)
  expect(await send('/pause')).toBe('done')
  expect(keys.at(-1)).not.toBe(lost)
})

it('believes a refusal, but not one that a guard gives after a lost try', async () => {
  const { keys } = network(
    'not-offered',
    'lost',
    'too-many-tries',
    'signed-out',
    'not-offered',
    200,
  )
  expect(await send()).toBe('not-offered')
  expect(await send()).toBe('too-many-tries')
  expect(await send()).toBe('signed-out')
  expect(await send()).toBe('not-offered')
  expect(await send()).toBe('done')
  const [first, ...later] = keys
  expect(new Set(later.slice(0, 4)).size).toBe(1)
  expect(later).not.toContain(first)
  expect(later.at(-1)).not.toBe(later[0])
})

it('keeps the key of a command that is still on its way when another one is answered', async () => {
  const { keys } = network('lost', 'lost', 200, 'lost', 200)
  const slow = command('/ask', done).catch(() => 'lost')
  // The last try of the slow one leaves after this answer.
  await vi.advanceTimersByTimeAsync(500)
  await command('/other', done)
  await vi.runAllTimersAsync()
  expect(await slow).toBe('lost')
  await send('/ask')
  expect(keys).toHaveLength(5)
  expect([keys[1], keys[3], keys[4]]).toEqual([keys[0], keys[0], keys[0]])
})
