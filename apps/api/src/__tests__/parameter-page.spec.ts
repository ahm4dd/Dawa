import {
  parameterChanges,
  parameterList,
  pharmacyRegistration,
  registeredPharmacyList,
} from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { Parameters } from '@/shared-kernel/parameters.js'

import { Browser, firstAdministrator } from './browser.js'
import { refusal } from './people.js'
import { startServer } from './server.js'

import type { TestServer } from './server.js'
import type { ChangeParameterBody, Parameter } from '@dawa/contracts'

let server: TestServer
let admin: Browser

beforeAll(async () => {
  server = await startServer(undefined, undefined, { port: 4000, trustedProxies: 1 })
  admin = await firstAdministrator(server)
})
afterAll(async () => server.stop())

const list = async () => admin.get('/v1/parameters', parameterList)
const changes = async () => admin.get('/v1/parameters/changes', parameterChanges)
const one = async (id: string): Promise<Parameter | undefined> =>
  (await list()).parameters.find((each) => each.id === id)
const current = async () => server.app.get(Parameters).current()

/** From the newest version, unless the test says something else. */
async function change(
  body: Pick<ChangeParameterBody, 'id' | 'value'> & Partial<ChangeParameterBody>,
  by = admin,
): Promise<Response> {
  const { version } = await list()
  return by.send('/v1/parameters/change', { version, reason: 'Too short in the evening', ...body })
}

describe('FR-ADM-020 administrators change limits and times', () => {
  it('shows each with its range, its standard, and when a change counts', async () => {
    const { parameters } = await list()
    expect(parameters.length).toBeGreaterThan(20)
    expect(parameters.find(({ id }) => id === 'P-04')).toEqual({
      id: 'P-04',
      value: 120,
      standard: 120,
      least: 30,
      most: 240,
      unit: 'min',
      isLive: false,
    })
    expect(parameters.find(({ id }) => id === 'P-23')).toMatchObject({
      unit: 'packs',
      isLive: true,
    })
  })

  it('FR-ADM-022 a change counts, and is recorded with the person and the reason', async () => {
    const { version } = await list()
    expect((await change({ id: 'P-04', value: 90 })).status).toBe(200)
    expect(await current()).toMatchObject({ version: version + 1, holdMinutes: 90 })
    expect(await one('P-04')).toMatchObject({ value: 90, standard: 120 })
    const [newest, ...older] = await changes()
    expect(newest).toMatchObject({
      version: version + 1,
      by: (await admin.person())?.name,
      isMigration: false,
      reason: 'Too short in the evening',
      changes: [{ id: 'P-04', from: 120, to: 90 }],
    })
    // What came with Dawa itself names nobody.
    expect(older.at(-1)).toMatchObject({ version: 1, by: null, isMigration: true })
    const { rows } = (await server.database.current.execute(sql`
      SELECT actor_type, channel, after -> 'reason' AS reason FROM audit.record
      WHERE entity_type = 'parameters' ORDER BY seq DESC LIMIT 1`)) as unknown as {
      rows: unknown[]
    }
    expect(rows).toEqual([
      { actor_type: 'admin', channel: 'web', reason: 'Too short in the evening' },
    ])
  })

  it('offers only what fits to the other values, and refuses the rest', async () => {
    const { version } = await list()
    expect((await change({ id: 'P-03', value: 20 })).status).toBe(200)
    expect(await one('P-22')).toMatchObject({ value: 10, least: 3, most: 19 })
    for (const value of [2, 20]) {
      expect(await refusal(change({ id: 'P-22', value }))).toEqual({
        status: 400,
        code: 'request-invalid',
      })
    }
    for (const value of [3, 19]) expect((await change({ id: 'P-22', value })).status).toBe(200)
    expect((await current()).version).toBe(version + 3)
  })

  it('changes nothing if somebody else was faster', async () => {
    const { version } = await list()
    expect((await change({ id: 'P-11', value: 7, version })).status).toBe(200)
    expect(await refusal(change({ id: 'P-11', value: 3, version }))).toEqual({
      status: 409,
      code: 'wrong-state',
    })
    expect(await current()).toMatchObject({ visibleAnswers: 7 })
  })

  it('needs a reason, a whole number, and a parameter that exists', async () => {
    const before = await current()
    for (const wrong of [
      { id: 'P-04', value: 60, reason: '  a ' },
      { id: 'P-04', value: 60.5 },
      { id: 'P-04', value: -1 },
      { id: 'P-4; DROP', value: 60 },
    ]) {
      expect((await change(wrong)).status).toBe(400)
    }
    expect((await change({ id: 'P-99', value: 5 })).status).toBe(404)
    expect(await current()).toEqual(before)
  })
})

describe('NFR-SEC-13 a change needs the passkey of the last 15 minutes', () => {
  it('reading does not', async () => {
    const { code } = await admin.invite({ kind: 'admin', name: 'Careful' })
    const careful = await new Browser(server).join(code)
    const id = (await careful.person())?.id
    await server.database.current.execute(sql`
      UPDATE identity.session SET created_at = created_at - interval '16 minutes'
      WHERE account_id = ${id}`)
    const asked = { id: 'P-34', value: 14 }
    expect(await refusal(change(asked, careful))).toEqual({ status: 403, code: 'confirm-first' })
    expect((await careful.request('/v1/parameters')).status).toBe(200)
    expect(await current()).toMatchObject({ licenceWarningDays: 30 })
    await careful.confirm()
    expect((await change(asked, careful)).status).toBe(200)
    expect((await changes())[0]).toMatchObject({ by: 'Careful' })
  })

  it('FR-ADM-002 a decision about a pharmacy needs it too', async () => {
    const { code } = await admin.invite({ kind: 'admin', name: 'Late' })
    const late = await new Browser(server).join(code)
    const id = (await late.person())?.id
    await server.database.current.execute(sql`
      UPDATE identity.session SET created_at = created_at - interval '16 minutes'
      WHERE account_id = ${id}`)
    const [pharmacy] = await late.get('/v1/pharmacies', registeredPharmacyList)
    const path = `/v1/pharmacies/${pharmacy?.id}`
    const suspend = async () =>
      late.send(`${path}/decision`, {
        version: (await late.get(`${path}/registration`, pharmacyRegistration)).version,
        decision: { to: 'suspend', reason: 'safety' },
      })
    expect(await refusal(suspend())).toEqual({ status: 403, code: 'confirm-first' })
    await late.confirm()
    expect((await suspend()).status).toBe(200)
    expect(await late.get(`${path}/registration`, pharmacyRegistration)).toMatchObject({
      participation: 'suspended',
      decidedBy: 'Late',
    })
  })
})
