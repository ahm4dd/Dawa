import 'reflect-metadata'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Database } from '@dawa/database'
import pg from 'pg'

import { ActingContext } from '@/app/audit/acting.js'
import { Clock } from '@/app/clock/clock.js'
import { Settings } from '@/app/config/settings.js'
import { createApp } from '@/create-app.js'

import type { NestFastifyApplication } from '@nestjs/platform-fastify'

// The clocks run every 10 seconds, and some tests are longer: a round in the middle of one suspended
// a pharmacy whose licence had ended only for a moment. Here a clock runs when the test asks for it.
Clock.prototype.onApplicationBootstrap = () => {}

const serverUrl = process.env['TEST_DATABASE_URL']

export interface TestServer {
  readonly app: NestFastifyApplication
  readonly url: string
  readonly database: Database
  stop(): Promise<void>
}

/** Where a server keeps its data. The server drops it when it stops. */
export interface Store {
  readonly url?: string
  readonly dataDir?: string
  readonly drop: () => Promise<void>
}

/** An empty database on the server, or an empty folder for the embedded one. */
export async function createStore(): Promise<Store> {
  if (serverUrl) return createDatabase(serverUrl)
  const dataDir = await mkdtemp(join(tmpdir(), 'dawa-test-'))
  return { dataDir, drop: async () => rm(dataDir, { recursive: true, force: true }) }
}

/** A server on a free port with an empty database of its own, or with the data in `store`. */
export async function startServer(
  store?: Store,
  webRoot = '/nowhere',
  settings?: Partial<Settings>,
): Promise<TestServer> {
  const own = store ?? (serverUrl ? await createDatabase(serverUrl) : undefined)
  const app = await createApp(
    new Settings({
      host: '127.0.0.1',
      port: 0,
      databaseUrl: own?.url,
      dataDir: own?.dataDir,
      webRoot,
      samplePharmacies: !settings?.production,
      logLevel: 'warn',
      ...(settings ?? { demo: true }),
    }),
  )
  await app.listen(0, '127.0.0.1')
  return {
    app,
    url: await app.getUrl(),
    database: app.get(Database),
    async stop() {
      await app.close()
      await own?.drop()
    },
  }
}

async function createDatabase(base: string): Promise<Store> {
  const name = `test_${randomUUID().replaceAll('-', '')}`
  const run = async (statement: string): Promise<void> => {
    const client = new pg.Client({ connectionString: base })
    await client.connect()
    await client.query(statement)
    await client.end()
  }
  await run(`CREATE DATABASE ${name}`)
  const url = new URL(base)
  url.pathname = `/${name}`
  return { url: url.href, drop: async () => run(`DROP DATABASE ${name} WITH (FORCE)`) }
}

/** For statements that go around the API: the database wants to know who acts (INV-14). */
export const bySystem = async <T>(
  { app, database }: TestServer,
  work: () => Promise<T>,
): Promise<T> => app.get(ActingContext).asSystem(async () => database.transaction(work))

/** Reads a live stream the way a browser does. `next()` gives the next event, without its topic. */
export async function openStream(
  address: string,
  headers: Record<string, string> = {},
): Promise<{ next: () => Promise<string>; close: () => void }> {
  const abort = new AbortController()
  const response = await fetch(address, { signal: abort.signal, headers })
  if (!response.ok || !response.body) throw new Error(`Stream failed: ${response.status}`)
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  return {
    async next() {
      for (;;) {
        const end = buffer.indexOf('\n\n')
        if (end !== -1) {
          const message = buffer.slice(0, end)
          buffer = buffer.slice(end + 2)
          const data = /^data: (\w+) /mu.exec(message)?.[1]
          if (data) return data
          continue
        }
        const { done, value } = await reader.read()
        if (done) throw new Error('The stream ended')
        buffer += value
      }
    },
    close: () => abort.abort(),
  }
}

/**
 * Empties the demo, and waits until the news has arrived. With PostgreSQL it can come later than
 * the answer, and a stream that the test opens next would hear it.
 */
export async function resetDemo(url: string): Promise<void> {
  const everyone = await openStream(`${url}/v1/demo/streams`)
  await fetch(`${url}/v1/demo/reset`, { method: 'POST' })
  while ((await everyone.next()) !== 'reset');
  everyone.close()
}
