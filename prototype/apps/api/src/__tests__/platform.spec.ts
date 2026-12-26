import { medicineList } from '@dawa/contracts'
import { firstValueFrom, take, toArray } from 'rxjs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { LiveService } from '@/app/live/live.service.js'

import { openStream, startServer } from './server.js'

import type { TestServer } from './server.js'

const expectedKind = process.env['TEST_DATABASE_URL'] ? 'postgresql' : 'embedded'

let server: TestServer
beforeAll(async () => {
  server = await startServer()
})
afterAll(async () => server.stop())

describe('platform', () => {
  it('uses the database that was asked for', () => {
    expect(server.database.kind).toBe(expectedKind)
  })

  it('answers an unknown address with an RFC 9457 problem', async () => {
    const response = await fetch(`${server.url}/v1/nothing`)
    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).toContain('application/problem+json')
    expect(await response.json()).toMatchObject({ status: 404, code: 'not-found' })
  })

  it('tells a listener only after the commit, and only about its own topic', async () => {
    const live = server.app.get(LiveService)
    const heard: string[] = []
    const subscription = live.stream('pharmacy:a').subscribe(({ data }) => heard.push(String(data)))
    const finished = firstValueFrom(live.stream('pharmacy:a').pipe(take(2), toArray()))
    expect(heard).toEqual(['changed'])

    await server.database.transaction(async () => {
      await live.publish(['pharmacy:a', 'pharmacy:b'])
      expect(heard).toHaveLength(1)
    })
    await finished
    subscription.unsubscribe()
    expect(heard).toEqual(['changed', 'changed'])
  })

  it('tells nobody when the transaction fails', async () => {
    const live = server.app.get(LiveService)
    const heard: string[] = []
    const subscription = live.stream('pharmacy:c').subscribe(({ data }) => heard.push(String(data)))
    await expect(
      server.database.transaction(async () => {
        await live.publish(['pharmacy:c'])
        throw new Error('undo')
      }),
    ).rejects.toThrow('undo')
    await live.publish(['pharmacy:c'], 'reset')
    await expect.poll(() => heard).toEqual(['changed', 'reset'])
    subscription.unsubscribe()
  })

  it('brings a database change to an open browser stream', async () => {
    const stream = await openStream(`${server.url}/v1/streams/public`)
    expect(await stream.next()).toBe('changed')
    await server.app.get(LiveService).publishToEveryone('reset')
    expect(await stream.next()).toBe('reset')
    stream.close()
  })

  it('FR-CAT-010 lists forty medicines, each with spellings to search for', async () => {
    const response = await fetch(`${server.url}/v1/medicines`)
    const medicines = medicineList.parse(await response.json())
    expect(medicines).toHaveLength(40)
    expect(new Set(medicines.map(({ name }) => name)).size).toBe(40)
    for (const { spellings } of medicines) {
      for (const words of [spellings.ckb, spellings.ar]) {
        expect(words.join('')).toMatch(/^[\p{Script=Arabic}\s]+$/u)
      }
    }
  })
})
