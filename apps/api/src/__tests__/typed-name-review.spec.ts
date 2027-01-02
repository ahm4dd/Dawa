import { randomUUID } from 'node:crypto'

import { blockedNames, typedNamesToCheck } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { ListImport } from '@/modules/catalogue/application/services/list-import.js'
import { ForgetTypedNamesHandler } from '@/modules/discovery/application/commands/forget-typed-names.handler.js'

import { asAdministrator, Patient, refusal, sampleData } from './people.js'
import { bySystem, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

/** Not a medicine, so that no list will ever have it. */
const NAME = 'Zorvaqil'
const NOT_BLOCKABLE = { status: 409, code: 'name-not-blockable' }
const CONTROLLED = { status: 400, code: 'name-controlled' }
const GONE = { status: 409, code: 'wrong-state' }

let server: TestServer
let medicines: Medicine[]
let one: Pharmacy

const rowsOf = async <T>(query: SQL): Promise<T[]> =>
  ((await server.database.current.execute(query)) as unknown as { rows: T[] }).rows
const run = async (query: SQL): Promise<unknown> =>
  bySystem(server, async () => server.database.current.execute(query))

const read = async (path: string): Promise<unknown> =>
  (await fetch(`${server.url}${path}`, asAdministrator)).json()
const waiting = async () => typedNamesToCheck.parse(await read('/v1/typed-names'))
const blocked = async () => blockedNames.parse(await read('/v1/blocked-names'))
const send = async (path: string, body: object, { headers } = asAdministrator): Promise<Response> =>
  fetch(`${server.url}${path}`, {
    method: 'POST',
    headers: {
      ...headers,
      'content-type': 'application/json',
      'idempotency-key': randomUUID(),
    },
    body: JSON.stringify(body),
  })
const block = async (name: string) => send('/v1/blocked-names/block', { name })
const allow = async (key: string) => send('/v1/blocked-names/allow', { key })
const check = async (key: string, isReported = false) =>
  send('/v1/typed-names/check', { key, isReported })
/** Somebody new each time, because of the limit for typed names. */
const type = async (typed: { name: string; strength?: string; form?: string }): Promise<string> =>
  new Patient(server).askTyped(typed)

beforeAll(async () => {
  server = await startServer()
  const data = await sampleData(server)
  medicines = data.medicines
  ;[one] = data.pharmacies
})
beforeEach(async () => {
  await run(sql`TRUNCATE discovery.request, reservation.reservation CASCADE`)
  await run(sql`DELETE FROM catalogue.controlled_name WHERE NOT official`)
})
afterAll(async () => server.stop())

describe('FR-CAT-021 what patients have typed', () => {
  it('is one line for each name, however it was written, the most frequent first', async () => {
    await type({ name: 'Belfomax' })
    await type({ name: NAME, strength: '20mg' })
    await type({ name: 'ZORVAQIL', strength: '20 mg' })
    expect(await waiting()).toEqual([
      {
        key: 'zorvaqil 20 mg',
        name: 'ZORVAQIL',
        strength: '20 mg',
        form: null,
        times: 2,
        isReported: false,
      },
      expect.objectContaining({ name: 'Belfomax', times: 1 }),
    ])
  })

  it('FR-RSP-014 what a pharmacy has reported comes first', async () => {
    await type({ name: NAME })
    await one.answer('not-askable')
    await type({ name: 'Belfomax' })
    await type({ name: 'Belfomax' })
    expect(await waiting()).toMatchObject([
      { name: NAME, isReported: true },
      { name: 'Belfomax', isReported: false },
    ])
  })

  it('INV-03 says nothing about the patient, the request or the pharmacy', async () => {
    const patient = new Patient(server)
    const requestId = await patient.askTyped({ name: NAME })
    await one.answer('not-askable')
    const seen = JSON.stringify(await read('/v1/typed-names'))
    for (const secret of [patient.id, requestId, one.id]) expect(seen).not.toContain(secret)
  })

  it('leaves the list when somebody has looked at it, and only once', async () => {
    await type({ name: NAME })
    const [first] = await waiting()
    const answers = await Promise.all([check(first?.key ?? ''), check(first?.key ?? '')])
    expect(answers.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([200, 409])
    expect(await refusal(check('something else'))).toEqual(GONE)
    await type({ name: NAME })
    expect(await waiting()).toEqual([])
  })

  it('FR-RSP-014 comes back if a pharmacy reports it afterwards', async () => {
    await type({ name: NAME })
    await check('zorvaqil')
    await one.answer('not-askable')
    expect(await waiting()).toMatchObject([{ name: NAME, isReported: true }])
    // Whose page is older has not seen the report, and must not take it from the others.
    expect(await refusal(check('zorvaqil'))).toEqual(GONE)
    expect(await waiting()).toMatchObject([{ name: NAME, isReported: true }])
    expect((await check('zorvaqil', true)).status).toBe(200)
    expect(await waiting()).toEqual([])
  })

  it('INV-25 the mark changes nothing else, and the text still goes after P-69 days', async () => {
    const requestId = await type({ name: NAME })
    await check('zorvaqil')
    await expect(
      run(sql`UPDATE discovery.request_line SET typed_checked_at = now(), quantity = 2
        WHERE request_id = ${requestId}`),
    ).rejects.toMatchObject({ cause: { message: expect.stringContaining('INV-25') as string } })
    await run(sql`UPDATE discovery.request SET created_at = created_at - interval '31 days'
      WHERE id = ${requestId}`)
    await server.app.get(ForgetTypedNamesHandler).execute()
    expect(
      await rowsOf(sql`SELECT typed_name, typed_checked_at IS NOT NULL AS checked
        FROM discovery.request_line WHERE request_id = ${requestId}`),
    ).toEqual([{ typed_name: null, checked: true }])
  })
})

describe('INV-09 blocking a name', () => {
  it('counts at once, also for other ways of writing it, and takes it from the list', async () => {
    await type({ name: NAME, strength: '20 mg' })
    await type({ name: 'Belfomax' })
    expect((await block('Zorvaqil')).status).toBe(200)
    for (const name of [NAME, 'zorva qil', 'ZORVAQILforte']) {
      expect(await refusal(new Patient(server).tryToAskTyped({ name }))).toMatchObject(CONTROLLED)
    }
    expect(await waiting()).toMatchObject([{ name: 'Belfomax' }])
    expect(await blocked()).toMatchObject([{ key: 'zorvaqil', name: 'Zorvaqil' }])
  })

  it('stays blocked when the national list is imported again', async () => {
    await block(NAME)
    const before = await rowsOf(sql`SELECT count(*) FROM catalogue.controlled_name WHERE official`)
    await server.app.get(ListImport).onApplicationBootstrap()
    expect(await refusal(new Patient(server).tryToAskTyped({ name: NAME }))).toMatchObject(
      CONTROLLED,
    )
    expect(
      await rowsOf(sql`SELECT count(*) FROM catalogue.controlled_name WHERE official`),
    ).toEqual(before)
  })

  it('can be taken back once, and the name waits again', async () => {
    await type({ name: NAME })
    await block(NAME)
    expect((await allow('zorvaqil')).status).toBe(200)
    expect(await blocked()).toEqual([])
    expect(await waiting()).toMatchObject([{ name: NAME }])
    await type({ name: NAME })
    expect(await refusal(allow('zorvaqil'))).toEqual(GONE)
    // Who and when stays.
    expect(
      await rowsOf(sql`SELECT added_by = removed_by AS same, removed_at >= added_at AS later
        FROM catalogue.controlled_name WHERE search_key = 'zorvaqil'`),
    ).toEqual([{ same: true, later: true }])
    expect((await block(NAME)).status).toBe(200)
    expect(await blocked()).toHaveLength(1)
  })

  it('a name of the national list cannot be allowed, also if it was blocked here too', async () => {
    const [official] = await rowsOf<{ key: string }>(
      sql`SELECT search_key AS key FROM catalogue.controlled_name WHERE official ORDER BY 1 LIMIT 1`,
    )
    expect(await refusal(allow(official?.key ?? ''))).toEqual(GONE)
    await block(NAME)
    await run(sql`UPDATE catalogue.controlled_name SET official = true
      WHERE search_key = 'zorvaqil'`)
    expect(await refusal(allow('zorvaqil'))).toEqual(GONE)
    await run(sql`UPDATE catalogue.controlled_name SET official = false
      WHERE search_key = 'zorvaqil'`)
  })

  it('refuses what would also block a medicine of the list, and what is too short', async () => {
    const listed = medicines[0]?.name ?? ''
    for (const name of [
      listed,
      listed.slice(0, 6),
      'Ointment',
      'eye',
      'Ксанакс',
      'ab 12',
      '12345',
    ]) {
      expect(await refusal(block(name))).toEqual(NOT_BLOCKABLE)
    }
    expect(await blocked()).toEqual([])
    await new Patient(server).ask(medicines[0] as Medicine)
  })

  it('refuses the whole name of every medicine, however often it repeats a word', async () => {
    const names = await rowsOf<{ name: string }>(sql`
      SELECT DISTINCT n.name FROM catalogue.product_name n
      JOIN catalogue.product p ON p.id = n.product_id
      WHERE p.status = 'active' AND NOT p.controlled AND char_length(n.name) <= 80
        AND strpos(replace(n.search_key, ' ', ''),
          replace(catalogue.comparable(n.name), ' ', '')) = 0
      ORDER BY 1`)
    // The unusual ones: in all others, the whole name stands in the search key too.
    expect(names.length).toBeGreaterThan(100)
    const blockable: string[] = []
    for (const { name } of names.filter((_, place) => place % 25 === 0)) {
      if ((await block(name)).status !== 409) blockable.push(name)
    }
    expect(blockable).toEqual([])
    // The second is only a title, because the official name is misspelled. The third is a family.
    for (const name of [
      'Calcium Carbonate +Magnesium Carbonate',
      'Insulin Glulisine',
      'cefalexin',
    ]) {
      expect(await refusal(block(name))).toEqual(NOT_BLOCKABLE)
    }
  })

  it('two administrators at the same moment block it once', async () => {
    const answers = await Promise.all([block(NAME), block('zorvaqil')])
    expect(answers.map(({ status }) => status)).toEqual([200, 200])
    expect(await blocked()).toHaveLength(1)
  })
})

it('SRS 5.13 only administrators see and change this', async () => {
  for (const headers of [
    { 'x-demo-as': 'pharmacy:1' },
    { 'x-demo-as': `patient:${randomUUID()}` },
  ]) {
    for (const path of ['/v1/typed-names', '/v1/blocked-names']) {
      expect((await fetch(`${server.url}${path}`, { headers })).status).toBe(403)
    }
    expect((await send('/v1/blocked-names/block', { name: NAME }, { headers })).status).toBe(403)
  }
})
