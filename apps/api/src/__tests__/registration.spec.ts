import { randomUUID } from 'node:crypto'

import { created, pharmacyRegistration, registeredPharmacyList } from '@dawa/contracts'
import { auditRecord } from '@dawa/database/audit'
import { eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { RegisterAsAdministratorHandler } from '@/modules/pharmacy/application/commands/register-as-administrator.handler.js'
import { DecideOnPharmacyHandler } from '@/modules/pharmacy/index.js'
import { toNewPharmacy } from '@/modules/pharmacy/interface/mappers/pharmacy-registration.js'

import { asAdministrator, Patient, refusal, sampleData } from './people.js'
import { bySystem, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { NewPharmacy, WrittenPapers } from '@dawa/contracts'

/** FR-ADM-003 needs two of them. The other one is signed in on the page. */
const COLLEAGUE = 'Second administrator'

let server: TestServer
let one: Pharmacy
let signedIn: string

beforeAll(async () => {
  server = await startServer()
  ;[one] = (await sampleData(server)).pharmacies
  const { rows } = (await server.database.current.execute(
    sql`SELECT id FROM identity.account WHERE kind = 'admin'`,
  )) as unknown as { rows: { id: string }[] }
  signedIn = rows[0]?.id ?? ''
  await bySystem(server, async () =>
    server.database.current.execute(sql`
      INSERT INTO identity.account (kind, name, is_demo) VALUES ('admin', ${COLLEAGUE}, true)`),
  )
})
afterAll(async () => server.stop())

const post = async (path: string, body: unknown): Promise<Response> =>
  fetch(`${server.url}${path}`, {
    method: 'POST',
    headers: {
      ...asAdministrator.headers,
      'content-type': 'application/json',
      'idempotency-key': randomUUID(),
    },
    body: JSON.stringify(body),
  })
const read = async (path: string): Promise<unknown> =>
  (await fetch(`${server.url}${path}`, asAdministrator)).json()
const registration = async (id: string) =>
  pharmacyRegistration.parse(await read(`/v1/pharmacies/${id}/registration`))
const all = async () => registeredPharmacyList.parse(await read('/v1/pharmacies'))

const papers: WrittenPapers = {
  legalName: 'Example Ltd',
  ownerName: 'Example pharmacist',
  syndicateNumber: 'S-1',
  district: 'Example district',
  latitude: 35.5612,
  longitude: 45.4301,
}
const written = (licence: string): NewPharmacy => ({
  name: { ckb: `نموونە ${licence}`, ar: `مثال ${licence}`, en: `Example ${licence}` },
  address: { ckb: 'نموونە', ar: 'مثال', en: 'Example' },
  phone: '+964 000 000 0009',
  licence: { number: licence, authority: 'Example authority', expiresOn: '2099-12-31' },
  papers,
})
const register = async (licence: string): Promise<string> => {
  const response = await post('/v1/pharmacies', written(licence))
  expect(response.status).toBe(201)
  return created.parse(await response.json()).id
}
/** Connections that wait for a lock. */
const stopped = async (): Promise<unknown[]> => {
  const { rows } = (await server.database.current.execute(sql`
    SELECT 1 AS one FROM pg_stat_activity
    WHERE datname = current_database() AND wait_event_type = 'Lock'`)) as unknown as {
    rows: unknown[]
  }
  return rows
}
const records = async (id: string) =>
  server.database.current
    .select()
    .from(auditRecord)
    .where(eq(auditRecord.entityId, id))
    .orderBy(auditRecord.seq)

const correct = async (id: string, changed: Partial<WrittenPapers>): Promise<Response> => {
  const { version, papers: now } = await registration(id)
  const decision = { to: 'correct', papers: { ...now, ...changed } }
  return post(`/v1/pharmacies/${id}/decision`, { version, decision })
}

describe('FR-PHA-001 an administrator registers a pharmacy on a page', () => {
  it('FR-PHA-004 waits with everything that was written, and the record says who it was', async () => {
    const id = await register('PAGE-1')
    const { name, address, phone, licence } = written('PAGE-1')
    expect(await registration(id)).toMatchObject({
      name,
      address,
      phone,
      licence,
      papers,
      participation: 'waiting',
      hasHours: false,
    })
    expect(await records(id)).toMatchObject([{ actorType: 'admin', actorId: signedIn }])
  })

  it('FR-ADM-003 cannot be accepted by the same administrator, only by another one', async () => {
    const id = await register('PAGE-2')
    const { may, version, number } = await registration(id)
    expect(may).toEqual(['reject'])
    const own = post(`/v1/pharmacies/${id}/decision`, { version, decision: { to: 'verify' } })
    expect(await refusal(own)).toEqual({ status: 403, code: 'forbidden' })
    const other = server.app.get(DecideOnPharmacyHandler)
    await other.execute(COLLEAGUE, number, { to: 'verify' }, { store: true })
    expect((await registration(id)).participation).toBe('active')
    // FR-PHA-015: accepted, but without hours nobody asks it, and the list says so.
    const listed = await all()
    expect(listed.find((each) => each.id === id)).toMatchObject({ hasHours: false })
    expect(listed.find((each) => each.id === one.id)).toMatchObject({ hasHours: true })
  })

  it('INV-18 not with the licence of another one, and then nothing is stored', async () => {
    const before = await all()
    const taken = (await registration(one.id)).licence?.number ?? ''
    expect(await refusal(post('/v1/pharmacies', written(taken)))).toEqual({
      status: 409,
      code: 'licence-taken',
    })
    expect(await all()).toEqual(before)
  })

  it.each([
    ['a licence that has ended', { licence: { ...written('X').licence, expiresOn: '2026-12-31' } }],
    ['a place outside Iraq', { papers: { ...papers, latitude: 45.43, longitude: 35.56 } }],
    ['a name that is missing in one language', { name: { ckb: '', ar: 'مثال', en: 'Example' } }],
    ['no pharmacist', { papers: { ...papers, ownerName: ' ' } }],
    ['a phone number with words', { phone: 'call me' }],
  ] as const)('not with %s', async (_, wrong) => {
    const before = await all()
    const response = await post('/v1/pharmacies', { ...written('WRONG-1'), ...wrong })
    expect([400, 409]).toContain(response.status)
    expect(await all()).toEqual(before)
  })

  // The embedded database has one connection, so nothing can happen in between there.
  it.runIf(process.env['TEST_DATABASE_URL'])('gives two at the same time two numbers', async () => {
    const { promise: waiting, resolve: goOn } = Promise.withResolvers<void>()
    const { promise: registered, resolve: isRegistered } = Promise.withResolvers<void>()
    const first = bySystem(server, async () => {
      const id = await server.app
        .get(RegisterAsAdministratorHandler)
        .execute(signedIn, toNewPharmacy(written('BOTH-1')))
      isRegistered()
      await waiting
      return id
    })
    await registered
    const second = register('BOTH-2')
    await expect.poll(stopped).toHaveLength(1).finally(goOn)
    const ids = await Promise.all([first, second])
    const numbers = (await all()).filter(({ id }) => ids.includes(id)).map((each) => each.number)
    expect(new Set(numbers).size).toBe(2)
  })

  it('§5.13 nobody of a pharmacy and no patient does it', async () => {
    for (const somebody of [one, new Patient(server)]) {
      expect(await refusal(somebody.send('/v1/pharmacies', written('NOBODY-1')))).toEqual({
        status: 403,
        code: 'forbidden',
      })
    }
  })
})

describe('FR-PHA-008 an administrator corrects what stands in the papers', () => {
  it('while it takes part, and the record keeps the old text', async () => {
    const before = await registration(one.id)
    expect(before).toMatchObject({ participation: 'active', hasHours: true })
    expect((await correct(one.id, { legalName: 'Corrected Ltd', latitude: 35.57 })).status).toBe(
      200,
    )
    expect(await registration(one.id)).toMatchObject({
      participation: 'active',
      papers: { ...before.papers, legalName: 'Corrected Ltd', latitude: 35.57 },
    })
    expect((await records(one.id)).at(-1)).toMatchObject({
      actorId: signedIn,
      before: { legal_name: before.papers?.legalName },
      after: { legal_name: 'Corrected Ltd' },
    })
  })

  it('not for one that waits: it is refused and registered again', async () => {
    const id = await register('PAGE-3')
    expect(await refusal(correct(id, { district: 'Other' }))).toEqual({
      status: 409,
      code: 'wrong-state',
    })
  })

  it('not to a place outside Iraq', async () => {
    expect((await correct(one.id, { latitude: 0 })).status).toBe(400)
  })
})
