import { randomUUID } from 'node:crypto'

import { pharmacyRegistration, registeredPharmacyList } from '@dawa/contracts'
import { auditRecord } from '@dawa/database/audit'
import { desc, eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DecideOnPharmacyHandler, RegisterPharmacyHandler } from '@/modules/pharmacy/index.js'

import { asAdministrator, Patient, refusal, sampleData } from './people.js'
import { bySystem, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { AskedDecision, NewPharmacy } from '@/modules/pharmacy/index.js'
import type { DecidedPharmacy, Medicine, PharmacyDecisionBody } from '@dawa/contracts'

/** FR-ADM-003 needs two of them. The other one is signed in on the page. */
const COLLEAGUE = 'Second administrator'
const DONE = { status: 200 }
const WRONG_STATE = { status: 409, code: 'wrong-state' }

let server: TestServer
let medicine: Medicine
let one: Pharmacy
let two: Pharmacy
let signedIn: { id: string; name: string }

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  medicine = sample.medicines[0] as Medicine
  ;[one, two] = sample.pharmacies
  const { rows } = (await server.database.current.execute(
    sql`SELECT id, name FROM identity.account WHERE kind = 'admin'`,
  )) as unknown as { rows: { id: string; name: string }[] }
  signedIn = rows[0] as typeof signedIn
  await bySystem(server, async () =>
    server.database.current.execute(sql`
      INSERT INTO identity.account (kind, name, is_demo) VALUES ('admin', ${COLLEAGUE}, true)`),
  )
})
afterAll(async () => server.stop())

const read = async (path: string): Promise<unknown> =>
  (await fetch(`${server.url}${path}`, asAdministrator)).json()
const registration = async (id: string) =>
  pharmacyRegistration.parse(await read(`/v1/pharmacies/${id}/registration`))
const listed = async (id: string) =>
  registeredPharmacyList.parse(await read('/v1/pharmacies')).find((each) => each.id === id)

const send = async (id: string, body: PharmacyDecisionBody): Promise<Response> =>
  fetch(`${server.url}/v1/pharmacies/${id}/decision`, {
    method: 'POST',
    headers: {
      ...asAdministrator.headers,
      'content-type': 'application/json',
      'idempotency-key': randomUUID(),
    },
    body: JSON.stringify(body),
  })
/** Like somebody who has just read the page. */
const decide = async (id: string, decision: DecidedPharmacy): Promise<Response> =>
  send(id, { version: (await registration(id)).version, decision })

const fresh = (licence: string, name = 'Example'): NewPharmacy => ({
  name: { ckb: `نموونە ${name}`, ar: `مثال ${name}`, en: name },
  papers: {
    legalName: 'Example Ltd',
    ownerName: 'Example pharmacist',
    syndicateNumber: 'S-1',
    district: 'Example district',
    latitude: 35.56,
    longitude: 45.43,
  },
  licence: { number: licence, authority: 'Example authority', expiresOn: '2099-12-31' },
  addressCkb: 'نموونە',
  addressAr: 'مثال',
  addressEn: 'Example',
  hours: { opensAt: '00:00', closesAt: '00:00' },
  phone: '+964 000 000 0009',
})
const register = async (licence: string, { by = COLLEAGUE, name = licence } = {}) =>
  server.app.get(RegisterPharmacyHandler).execute(by, fresh(licence, name), { store: true })
const byCommand = async (number: number, asked: AskedDecision) =>
  server.app.get(DecideOnPharmacyHandler).execute(COLLEAGUE, number, asked, { store: true })

describe('FR-ADM-002 an administrator decides about a new pharmacy on its page', () => {
  it('FR-ADM-001 finds it in the queue, accepts it, and the record says who it was', async () => {
    const { id } = await register('QUEUE-1')
    expect(await listed(id)).toMatchObject({ participation: 'waiting', licenceEndsOn: null })
    expect(await registration(id)).toMatchObject({
      may: ['verify', 'reject'],
      decidedBy: COLLEAGUE,
      isLicenceOver: false,
      sameName: [],
    })
    expect(await decide(id, { to: 'verify' })).toMatchObject(DONE)
    expect(await registration(id)).toMatchObject({
      participation: 'active',
      may: ['renew', 'correct', 'suspend', 'deactivate'],
      decidedBy: signedIn.name,
    })
    const [record] = await server.database.current
      .select()
      .from(auditRecord)
      .where(eq(auditRecord.entityId, id))
      .orderBy(desc(auditRecord.seq))
      .limit(1)
    expect(record).toMatchObject({
      actorType: 'admin',
      actorId: signedIn.id,
      after: { state: 'VERIFIED', decided_by: signedIn.id },
    })
    await decide(id, { to: 'deactivate' })
  })

  it('FR-ADM-003 cannot accept what the same person has registered', async () => {
    const { id, number } = await register('OWN-1', { by: signedIn.name })
    expect(await registration(id)).toMatchObject({ may: ['reject'], isLicenceOver: false })
    expect(await refusal(decide(id, { to: 'verify' }))).toEqual({ status: 403, code: 'forbidden' })
    expect((await byCommand(number, { to: 'verify' })).pharmacy.state).toBe('VERIFIED')
    await decide(id, { to: 'deactivate' })
  })

  it('FR-PHA-006 refuses it with a reason, and then nothing more can be decided', async () => {
    const { id } = await register('BAD-1')
    expect(await decide(id, { to: 'reject', reason: 'licence-problem' })).toMatchObject(DONE)
    expect(await registration(id)).toMatchObject({
      participation: 'refused',
      reason: 'licence-problem',
      may: [],
    })
    expect(await refusal(decide(id, { to: 'verify' }))).toEqual(WRONG_STATE)
    expect(await decide(id, { to: 'reject' } as DecidedPharmacy)).toMatchObject({ status: 400 })
  })

  it('reads that another one has the same name, until that one is gone', async () => {
    const first = await register('NAME-1', { name: 'Twin' })
    const second = await register('NAME-2', { name: 'TWIN' })
    expect((await registration(second.id)).sameName).toEqual([first.number])
    await decide(first.id, { to: 'reject', reason: 'other' })
    expect((await registration(second.id)).sameName).toEqual([])
    await decide(second.id, { to: 'reject', reason: 'other' })
  })
})

describe('FR-ADM-004 an administrator stops a pharmacy on its page', () => {
  it('INV-21 ends its reservations at once, tells why, and brings it back', async () => {
    await resetDemo(server.url)
    const patient = new Patient(server)
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await patient.reserve(requestId, one)
    expect(await decide(one.id, { to: 'suspend', reason: 'safety' })).toMatchObject(DONE)
    expect(await patient.ended()).toMatchObject([{ pharmacy: { id: one.id } }])
    expect(await listed(one.id)).toMatchObject({ participation: 'suspended' })
    expect(await registration(one.id)).toMatchObject({
      reason: 'safety',
      may: ['renew', 'correct', 'suspend', 'reinstate', 'deactivate'],
    })
    expect(await decide(one.id, { to: 'reinstate' })).toMatchObject(DONE)
    expect(await listed(one.id)).toMatchObject({ participation: 'active' })
  })

  it('does not bring back what somebody else has stopped for another reason since', async () => {
    await decide(two.id, { to: 'suspend', reason: 'owner-request' })
    const { version } = await registration(two.id)
    await byCommand(two.number, { to: 'suspend', reason: 'SAFETY' })
    const old = send(two.id, { version, decision: { to: 'reinstate' } })
    expect(await refusal(old)).toEqual(WRONG_STATE)
    expect(await registration(two.id)).toMatchObject({
      participation: 'suspended',
      reason: 'safety',
      decidedBy: COLLEAGUE,
    })
    expect(await decide(two.id, { to: 'reinstate' })).toMatchObject(DONE)
  })

  it('FR-PHA-009 renews a licence, and INV-18 not with the number of another one', async () => {
    const { licence } = await registration(two.id)
    const number = licence?.number ?? ''
    const renew = async (given: Partial<NonNullable<typeof licence>>) =>
      decide(one.id, {
        to: 'renew',
        licence: { number: 'NEW-1', authority: 'Example', expiresOn: '2099-01-01', ...given },
      })
    expect(await refusal(renew({ number }))).toEqual({ status: 409, code: 'licence-taken' })
    expect(await refusal(renew({ expiresOn: '2026-12-31' }))).toEqual(WRONG_STATE)
    expect((await registration(one.id)).licence?.number).not.toBe('NEW-1')
    expect(await renew({})).toMatchObject(DONE)
    expect((await registration(one.id)).licence).toEqual({
      number: 'NEW-1',
      authority: 'Example',
      expiresOn: '2099-01-01',
    })
  })

  it('warns in the list about a licence that ends soon', async () => {
    const { rows } = (await server.database.current.execute(
      sql`SELECT (pharmacy.today() + 5)::text AS day`,
    )) as unknown as { rows: { day: string }[] }
    const expiresOn = rows[0]?.day ?? ''
    const licence = { number: 'SOON-1', authority: 'Example', expiresOn }
    expect(await decide(one.id, { to: 'renew', licence })).toMatchObject(DONE)
    expect(await listed(one.id)).toMatchObject({ licenceEndsOn: expiresOn })
  })

  it('§5.13 nobody of a pharmacy and no patient decides', async () => {
    for (const somebody of [one, new Patient(server)]) {
      const sent = somebody.send(`/v1/pharmacies/${one.id}/decision`, {
        version: '',
        decision: { to: 'deactivate' },
      })
      expect(await refusal(sent)).toEqual({ status: 403, code: 'forbidden' })
    }
    expect(
      await refusal(send(randomUUID(), { version: '', decision: { to: 'deactivate' } })),
    ).toMatchObject({
      status: 404,
    })
  })
})
