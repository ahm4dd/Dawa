import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { firstAdministrator } from './browser.js'
import { sampleData } from './people.js'
import { startServer } from './server.js'

import type { TestServer } from './server.js'

const embedded = !process.env['TEST_DATABASE_URL']
let folder = ''
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'dawa-apart-'))
})
afterAll(async () => rm(folder, { recursive: true, force: true }))

const at = (name: string) => ({ dataDir: join(folder, name), drop: async () => {} })
const accountsIn = async ({ database }: TestServer): Promise<unknown> =>
  (
    (await database.current.execute(
      sql`SELECT kind, is_demo FROM identity.account`,
    )) as unknown as { rows: unknown[] }
  ).rows

/**
 * The demo lets anyone be anyone, so it must never open a database with real people.
 * Each test starts up to three servers on files, one after the other: slow on a busy machine.
 */
describe.runIf(embedded)(
  'demo and real accounts never share a database',
  { timeout: 60_000 },
  () => {
    it('the demo does not start with real accounts, and changes nothing there', async () => {
      const real = await startServer(at('real'), undefined, { port: 4000 })
      await firstAdministrator(real)
      await real.stop()
      await expect(startServer(at('real'))).rejects.toThrow('account')
      const again = await startServer(at('real'), undefined, { port: 4000 })
      expect(await accountsIn(again)).toEqual([{ kind: 'admin', is_demo: false }])
      await again.stop()
    })

    it('real sign-in does not start where the demo has been', async () => {
      const demo = await startServer(at('demo'))
      await sampleData(demo)
      await demo.stop()
      await expect(startServer(at('demo'), undefined, { port: 4000 })).rejects.toThrow(
        'of the demo',
      )
    })
  },
)
