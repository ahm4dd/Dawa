import { randomUUID } from 'node:crypto'
import { setTimeout } from 'node:timers/promises'

import { Database } from '@dawa/database'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { Settings } from '@/app/config/settings.js'
import { JobQueue } from '@/app/jobs/job-queue.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'

import { bySystem, createStore, startServer } from './server.js'

import type { Store, TestServer } from './server.js'
import type { Job } from '@/shared-kernel/jobs.js'

const TEST: Job<{ readonly id: string }> = { name: 'test' }
const FAILS: Job<{ readonly id: string }> = { name: 'test-fails' }
const SECRET = 'Zorvaqil'

let store: Store
let server: TestServer
let jobs: JobQueue
const done: string[] = []
const tries: string[] = []
const actors = new Set<string>()

/** The real queue, with two kinds of work that only this test has. */
async function startQueue(settings?: Partial<Settings>): Promise<void> {
  const { app } = server
  const own = new Settings({ ...app.get(Settings), ...settings })
  jobs = new JobQueue(app.get(Database), app.get(ActingAs), own)
  jobs.register(TEST, { times: 1, seconds: 1 }, async ({ id }) => {
    // Every real job does this. It must be a new transaction, and not that of the change.
    const { rows } = (await server.database.transaction(async () =>
      server.database.inTransaction.execute(
        sql`SELECT current_setting('dawa.actor_type', true) AS actor`,
      ),
    )) as { rows: { actor: string }[] }
    actors.add(rows[0]?.actor ?? 'nobody')
    done.push(id)
  })
  jobs.register(FAILS, { times: 2, seconds: 1 }, async ({ id }) => {
    tries.push(id)
    if (tries.filter((each) => each === id).length > 1) return
    await server.database.current.execute(sql`SELECT ${SECRET}::int`)
  })
  await jobs.onModuleInit()
  await jobs.onApplicationBootstrap()
}

beforeAll(async () => {
  store = await createStore()
  server = await startServer(store)
  await startQueue()
})
afterAll(async () => {
  await jobs.beforeApplicationShutdown()
  await server.stop()
})

const rowsOf = async (id: string): Promise<unknown[]> => {
  const { rows } = (await server.database.current.execute(
    sql`SELECT state, output::text AS output FROM pgboss.job WHERE data ->> 'id' = ${id}`,
  )) as { rows: unknown[] }
  return rows
}

describe('NFR-REL-03 work for after a change', () => {
  it('is done once the change is saved, and not before', async () => {
    const id = randomUUID()
    await bySystem(server, async () => {
      await jobs.add(TEST, { id })
      expect(done).not.toContain(id)
    })
    // Told by the database. Looking by itself, the worker would need up to 2 seconds.
    await vi.waitFor(() => expect(done).toContain(id), { timeout: 1000, interval: 10 })
  })

  it('many that come together do not wait for each other', async () => {
    const ids = Array.from({ length: 20 }, () => randomUUID())
    await bySystem(server, async () => {
      for (const id of ids) await jobs.add(TEST, { id })
    })
    await vi.waitFor(() => expect(done).toEqual(expect.arrayContaining(ids)), {
      timeout: 2000,
      interval: 10,
    })
  })

  it('does not exist if the change is undone', async () => {
    const id = randomUUID()
    const undone = bySystem(server, async () => {
      await jobs.add(TEST, { id })
      throw new Error('Undone')
    })
    await expect(undone).rejects.toThrow('Undone')
    expect(await rowsOf(id)).toEqual([])
  })

  it('cannot be added outside a transaction', async () => {
    await expect(jobs.add(TEST, { id: randomUUID() })).rejects.toThrow('inside a transaction')
  })

  it('is refused at once if nobody does it', async () => {
    const add = bySystem(server, async () => jobs.add({ name: 'nobody' }, {}))
    await expect(add).rejects.toThrow('Nobody does jobs of the kind nobody')
    expect(() => jobs.register({ name: 'late' }, { times: 0, seconds: 1 }, async () => {})).toThrow(
      'Too late',
    )
  })

  it('is done by another server if one dies in the middle of it', async () => {
    const id = randomUUID()
    await bySystem(server, async () => {
      await jobs.add(TEST, { id }, { from: new Date(Date.now() + 3_600_000) })
      // As it looks when a server has taken it and is gone.
      await server.database.current.execute(sql`
        UPDATE pgboss.job SET state = 'active', started_on = now() - interval '5 minutes',
          start_after = now() - interval '5 minutes' WHERE data ->> 'id' = ${id}`)
    })
    await jobs.lookAfter()
    await vi.waitFor(() => expect(done).toContain(id), 10_000)
  })

  it('NFR-OBS-06 is tried again, and the queue keeps no value from the error', async () => {
    const id = randomUUID()
    await bySystem(server, async () => jobs.add(FAILS, { id }))
    await vi.waitFor(() => expect(tries).toContain(id), 5000)
    await vi.waitFor(async () => {
      expect(await rowsOf(id)).toMatchObject([{ state: 'retry' }])
    }, 5000)
    expect(JSON.stringify(await rowsOf(id))).toContain('22P02')
    expect(JSON.stringify(await rowsOf(id))).not.toContain(SECRET)
    await vi.waitFor(async () => {
      expect(await rowsOf(id)).toMatchObject([{ state: 'completed' }])
    }, 10_000)
    expect(tries.filter((each) => each === id)).toHaveLength(2)
  })

  it('INV-14 is done by the system, in a transaction of its own', async () => {
    const id = randomUUID()
    await bySystem(server, async () => {
      await jobs.add(TEST, { id }, { from: new Date(Date.now() + 1000) })
    })
    await vi.waitFor(() => expect(done).toContain(id), 5000)
    expect([...actors]).toEqual(['system'])
  })

  it('is written down by a command for the terminal, and done by the server', async () => {
    const id = randomUUID()
    await jobs.beforeApplicationShutdown()
    await startQueue({ doesJobs: false })
    await bySystem(server, async () => jobs.add(TEST, { id }))
    await setTimeout(2500)
    expect(done).not.toContain(id)
    await jobs.beforeApplicationShutdown()
    await startQueue()
    await vi.waitFor(() => expect(done).toContain(id), 5000)
  })

  it('waits for its time, also over a restart', async () => {
    const id = randomUUID()
    await bySystem(server, async () => {
      await jobs.add(TEST, { id }, { from: new Date(Date.now() + 3000) })
    })
    await jobs.beforeApplicationShutdown()
    await setTimeout(500)
    expect(done).not.toContain(id)
    await startQueue()
    await vi.waitFor(() => expect(done).toContain(id), 10_000)
  })
})
