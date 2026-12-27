import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { problem } from '@dawa/contracts'
import { firstValueFrom, take, toArray } from 'rxjs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { LiveService } from '@/app/live/live.service.js'

import { openStream, startServer } from './server.js'

import type { TestServer } from './server.js'

const expectedKind = process.env['TEST_DATABASE_URL'] ? 'postgresql' : 'embedded'

const a = `patient:${randomUUID()}` as const
const c = `patient:${randomUUID()}` as const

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
    const subscription = live.stream([a]).subscribe(({ data }) => heard.push(String(data)))
    const finished = firstValueFrom(live.stream([a]).pipe(take(2), toArray()))
    expect(heard).toEqual(['changed *'])

    await server.database.transaction(async () => {
      await live.publish([a, `pharmacy:${randomUUID()}`])
      expect(heard).toHaveLength(1)
    })
    await finished
    subscription.unsubscribe()
    expect(heard).toEqual(['changed *', `changed ${a}`])
  })

  it('tells nobody when the transaction fails', async () => {
    const live = server.app.get(LiveService)
    const heard: string[] = []
    const subscription = live.stream([c]).subscribe(({ data }) => heard.push(String(data)))
    await expect(
      server.database.transaction(async () => {
        await live.publish([c])
        throw new Error('undo')
      }),
    ).rejects.toThrow('undo')
    await live.publish([c], 'reset')
    await expect.poll(() => heard).toEqual(['changed *', `reset ${c}`])
    subscription.unsubscribe()
  })

  it('brings a database change to an open browser stream', async () => {
    const stream = await openStream(`${server.url}/v1/demo/streams`)
    expect(await stream.next()).toBe('changed')
    await server.app.get(LiveService).publishToEveryone('reset')
    expect(await stream.next()).toBe('reset')
    stream.close()
  })

  it('one stream carries the news for several pages, and says whose it is', async () => {
    const response = await fetch(`${server.url}/v1/demo/streams?as=${a}&as=${c}`)
    const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader()
    await server.app.get(LiveService).publish([c, a])
    let text = ''
    while (!text.includes(`changed ${a}`)) text += (await reader?.read())?.value ?? ''
    await reader?.cancel()
    expect(text.indexOf(`data: changed ${c}`)).toBeGreaterThan(text.indexOf('data: changed *'))
    expect((await fetch(`${server.url}/v1/demo/streams?as=*`)).status).toBe(400)
  })

  it('only its own demo page may show the demo in a frame', async () => {
    const { headers } = await fetch(`${server.url}/v1/session`)
    expect(headers.get('content-security-policy')).toContain("frame-ancestors 'self'")
  })

  it('SAD §13.8 a live stream has the security headers too', async () => {
    const abort = new AbortController()
    const { headers } = await fetch(`${server.url}/v1/demo/streams?as=pharmacy:1`, {
      signal: abort.signal,
    })
    abort.abort()
    expect(headers.get('cache-control')).toContain('no-store')
    expect(headers.get('content-security-policy')).toContain("default-src 'self'")
    expect(headers.get('x-content-type-options')).toBe('nosniff')
  })

  it.each([
    ['is not one', '/v1/%zz-private', 400],
    ['has a part that is too long', `/v1/requests/private${'a'.repeat(200)}/close`, 414],
  ])(
    'answers an address that %s with a problem, and does not repeat it',
    async (_n, path, status) => {
      const response = await fetch(server.url + path, { method: 'POST' })
      expect(response.status).toBe(status)
      expect(response.headers.get('content-type')).toContain('application/problem+json')
      const text = await response.text()
      expect(text).not.toContain('private')
      expect(problem.parse(JSON.parse(text))).toMatchObject({ status, code: 'request-invalid' })
    },
  )

  it('serves the files of a new build without a restart', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'dawa-web-'))
    await mkdir(join(folder, 'assets'))
    await writeFile(join(folder, 'index.html'), 'first')
    const web = await startServer(undefined, folder)
    const read = async (path: string): Promise<[number, string]> => {
      const response = await fetch(web.url + path)
      return [response.status, await response.text()]
    }
    try {
      expect(await read('/pharmacy/2/requests')).toEqual([200, 'first'])
      await writeFile(join(folder, 'index.html'), 'second')
      await writeFile(join(folder, 'assets', 'new-1a2b.css'), 'a{}')
      expect(await read('/pharmacy/2/requests')).toEqual([200, 'second'])
      expect(await read('/assets/new-1a2b.css')).toEqual([200, 'a{}'])
      expect((await read('/assets/gone-1a2b.js'))[0]).toBe(404)
      expect((await read('/..%2f..%2fetc/passwd.txt'))[0]).not.toBe(200)

      // Only files say that a browser may keep them. The page is asked for each time.
      const cachingOf = async (path: string): Promise<string | null> =>
        (await fetch(web.url + path)).headers.get('cache-control')
      expect(await cachingOf('/pharmacy/2/requests')).toBe('public, max-age=0')
      expect(await cachingOf('/assets/new-1a2b.css')).toBe('public, max-age=31536000, immutable')
      expect(await cachingOf('/assets/gone-1a2b.js')).toBe('no-store')
    } finally {
      await web.stop()
      await rm(folder, { recursive: true })
    }
  })
})
