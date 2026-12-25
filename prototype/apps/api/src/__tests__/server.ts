import 'reflect-metadata'
import { randomUUID } from 'node:crypto'

import { Database } from '@dawa/database'
import pg from 'pg'

import { Settings } from '@/app/config/settings.js'
import { createApp } from '@/create-app.js'

import type { NestFastifyApplication } from '@nestjs/platform-fastify'

const serverUrl = process.env['TEST_DATABASE_URL']

export interface TestServer {
  readonly app: NestFastifyApplication
  readonly url: string
  readonly database: Database
  stop(): Promise<void>
}

/** A server on a free port with an empty database of its own. */
export async function startServer(): Promise<TestServer> {
  const own = serverUrl ? await createDatabase(serverUrl) : undefined
  const app = await createApp(
    new Settings({
      host: '127.0.0.1',
      port: 0,
      databaseUrl: own?.url,
      dataDir: undefined,
      webRoot: '/nowhere',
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

async function createDatabase(base: string): Promise<{ url: string; drop: () => Promise<void> }> {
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

/** Reads a live stream the way a browser does. `next()` gives the next event that is not a heartbeat. */
export async function openStream(
  address: string,
): Promise<{ next: () => Promise<string>; close: () => void }> {
  const abort = new AbortController()
  const response = await fetch(address, { signal: abort.signal })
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
          const data = /^data: (.+)$/mu.exec(message)?.[1]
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
