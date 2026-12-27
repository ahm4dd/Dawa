import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { LiveService } from '@/app/live/live.service.js'

import { startServer } from './server.js'

import type { TestServer } from './server.js'

let server: TestServer
beforeAll(async () => {
  server = await startServer()
})
afterEach(() => vi.restoreAllMocks())
afterAll(async () => server.stop())

const ask = async (name: 'live' | 'ready'): Promise<{ status: number; body: unknown }> => {
  const response = await fetch(`${server.url}/health/${name}`)
  return { status: response.status, body: await response.json() }
}
const YES = { status: 200, body: { ok: true } }
const NO = { status: 503, body: { ok: false } }

describe('NFR-OBS-04 health', () => {
  it('is alive and ready, for everybody who asks', async () => {
    expect(await ask('live')).toEqual(YES)
    expect(await ask('ready')).toEqual(YES)
  })

  it('is not ready when it hears nothing of itself for a minute, until it does again', async () => {
    const later = performance.now() + 61_000
    vi.spyOn(performance, 'now').mockImplementation(() => later)
    expect(await ask('ready')).toEqual(NO)
    expect(await ask('live')).toEqual(YES)
    const live = server.app.get(LiveService)
    await live.beat()
    await vi.waitFor(() => expect(live.silentFor()).toBe(0))
    expect(await ask('ready')).toEqual(YES)
  })

  it('is not ready when the database does not answer', async () => {
    vi.spyOn(server.database, 'current', 'get').mockImplementation(() => {
      throw new Error('No connection')
    })
    expect(await ask('ready')).toEqual(NO)
    expect(await ask('live')).toEqual(YES)
    vi.restoreAllMocks()
    expect(await ask('ready')).toEqual(YES)
  })

  // Last, because this question stays open.
  it('asks a database that hangs only once', async () => {
    const execute = vi
      .spyOn(server.database.current, 'execute')
      .mockReturnValue(new Promise(() => {}) as never)
    expect(await Promise.all([ask('ready'), ask('ready')])).toEqual([NO, NO])
    expect(execute).toHaveBeenCalledTimes(1)
  })
})
