import { pharmacyRegistration } from '@dawa/contracts'
import { auditRecord } from '@dawa/database/audit'
import { sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { explain, readCommand, runCommand, servicesOf } from '@/cli/pharmacy-command.js'
import { DemoData } from '@/modules/demo/application/ports/demo-data.js'
import { EndOverdueRequestsHandler } from '@/modules/discovery/application/commands/end-overdue-requests.handler.js'
import { SuspendExpiredHandler } from '@/modules/pharmacy/application/commands/suspend-expired.handler.js'
import { PharmacyRepository } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'
import { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import { LicenceClock } from '@/modules/pharmacy/interface/jobs/licence-clock.js'

import { asAdministrator, asking, memberOf, Patient, refusal, sampleData } from './people.js'
import { bySystem, openStream, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Services } from '@/cli/pharmacy-command.js'
import type { AskedDecision, NewPharmacy } from '@/modules/pharmacy/index.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

const NOT_ACTIVE = { status: 409, code: 'pharmacy-not-active' }
const NOT_OFFERED = { status: 409, code: 'not-offered' }
const store = { store: true }
/** FR-ADM-003 needs two of them. */
const COLLEAGUE = 'Second administrator'

let server: TestServer
let medicine: Medicine
let pharmacies: Pharmacy[]
let one: Pharmacy
let two: Pharmacy
let patient: Patient
let services: Services
let administrator: string

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  medicine = sample.medicines[0] as Medicine
  ;({ pharmacies } = sample)
  ;[one, two] = sample.pharmacies
  services = servicesOf(server.app)
  const { rows } = await run(sql`SELECT name FROM identity.account WHERE kind = 'admin'`)
  administrator = String(rows[0]?.['name'])
  await bySystem(server, async () =>
    server.database.current.execute(sql`
      INSERT INTO identity.account (kind, name, is_demo) VALUES ('admin', ${COLLEAGUE}, true)`),
  )
})
beforeEach(async () => {
  await resetDemo(server.url)
  patient = new Patient(server)
})
/** Every test starts with three pharmacies that take part. */
afterEach(async () => {
  vi.restoreAllMocks()
  for (const { number } of pharmacies) {
    await decide(number, { to: 'renew', licence: { expiresOn: '2099-12-31' } })
    await decide(number, { to: 'reinstate' })
  }
})
afterAll(async () => server.stop())

async function run(statement: SQL) {
  return (await server.database.current.execute(statement)) as unknown as {
    rows: Record<string, unknown>[]
  }
}

const decide = async (number: number, asked: AskedDecision) =>
  services.decide.execute(COLLEAGUE, number, asked, store)

/** Time passes. Without the triggers, because no command can write such a day. */
async function licenceEnds(pharmacy: Pharmacy, inDays: number): Promise<void> {
  await server.database.transaction(async () => {
    await run(sql`SET LOCAL session_replication_role = replica`)
    await run(sql`
      UPDATE pharmacy.pharmacy SET licence_expires_on = pharmacy.today() + ${inDays}::int
      WHERE id = ${pharmacy.id}`)
  })
}

async function refused(statement: SQL): Promise<string> {
  try {
    await bySystem(server, async () => server.database.current.execute(statement))
  } catch (error) {
    return (error as { cause: Error }).cause.message
  }
  return 'accepted'
}

const update = (values: SQL): SQL =>
  sql`UPDATE pharmacy.pharmacy SET ${values} WHERE id = ${one.id}`

/** One round of the clock, without waiting for it. */
const tick = async (): Promise<void> =>
  (server.app.get(LicenceClock) as unknown as { round: () => Promise<void> }).round()

const badMoment = (code: string): Error => Object.assign(new Error(code), { code })

/** What `pnpm pharmacy` prints. */
const command = async (...args: string[]): Promise<string> =>
  (await runCommand(services, readCommand(args))).join('\n')

const reserveAt = async (requestId: string, pharmacy: Pharmacy) =>
  patient.tryToReserve(requestId, pharmacy)

const reserveAtOne = async (): Promise<void> => {
  const requestId = await patient.ask(medicine)
  await one.answer('available')
  await patient.reserve(requestId, one)
}

/** The next decision finds another state or licence than the one it has loaded. */
const somebodyIsFaster = (): void => {
  const repository = server.app.get(PharmacyRepository, { strict: false })
  vi.spyOn(repository, 'save').mockResolvedValueOnce(false)
}

const minutesLeft = async (): Promise<number> => {
  const [own] = await patient.requests()
  return Math.round((Date.parse(own?.expiresAt ?? '') - Date.now()) / 60_000)
}

/** The middle of the city: no real pharmacy. */
const papers = {
  legalName: 'Example Ltd',
  ownerName: 'Example pharmacist',
  syndicateNumber: 'S-1',
  district: 'Example district',
  latitude: 35.56,
  longitude: 45.43,
}

const newPharmacy = (number: string): NewPharmacy => ({
  name: { ckb: 'دەرمانخانەی نموونە', ar: 'صيدلية المثال', en: 'Example Pharmacy' },
  papers,
  licence: { number, authority: 'Example authority', expiresOn: '2099-12-31' },
  addressCkb: 'نموونە',
  addressAr: 'مثال',
  addressEn: 'Example',
  // Day and night, so that the tests do not depend on the clock.
  hours: { opensAt: '00:00', closesAt: '00:00' },
  phone: '+964 000 000 0009',
})

const recordsOf = async (pharmacy: { id: string }) =>
  server.database.current
    .select()
    .from(auditRecord)
    .where(sql`${auditRecord.entityId} = ${pharmacy.id}`)
    .orderBy(auditRecord.seq)

/** The records about pharmacy one that `work` has added. */
const addedToOne = async (work: () => Promise<unknown>) => {
  const before = (await recordsOf(one)).length
  await work()
  return (await recordsOf(one)).slice(before)
}
/** When the pharmacist of pharmacy one changed. */
const changedAt = async (): Promise<unknown> =>
  (await run(sql`SELECT owner_changed_at FROM pharmacy.pharmacy WHERE id = ${one.id}`)).rows
const colleagueId = async (): Promise<unknown> =>
  (await run(sql`SELECT id FROM identity.account WHERE name = ${COLLEAGUE}`)).rows[0]?.['id']

describe('FR-AUD-002 who has decided about a pharmacy', () => {
  it('INV-14 every decision has one record with the name, also twice by the same one', async () => {
    const decidedBy = await colleagueId()
    const { number } = one
    const decisions = [
      [
        { to: 'suspend', reason: 'OTHER' },
        { state: 'SUSPENDED', state_reason: 'OTHER' },
      ],
      [{ to: 'reinstate' }, { state: 'VERIFIED', state_reason: null }],
      // The paper was read again and says the same.
      [{ to: 'renew', licence: {} }, {}],
      [{ to: 'renew', licence: {} }, {}],
    ] as const
    for (const [asked, change] of decisions) {
      const records = await addedToOne(async () => decide(number, asked))
      expect(records).toMatchObject([{ actorType: 'operator', action: 'changed' }])
      expect(records[0]?.after).toEqual({
        ...change,
        decided_by: decidedBy,
        decided_at: expect.any(String),
      })
    }
  })

  it('whoever changes something else is not taken for a decision', async () => {
    await decide(one.number, { to: 'renew', licence: {} })
    const records = await addedToOne(async () => {
      await one.pause(15)
      await one.resume()
      await bySystem(server, async () => run(update(sql`phone = '+964 000 000 0008'`)))
      await bySystem(server, async () => run(update(sql`phone = '+964 000 000 0001'`)))
    })
    expect(records).toHaveLength(4)
    for (const { before, after } of records) {
      expect(Object.keys({ ...before, ...after }).join(' ')).not.toContain('decided')
    }
  })

  it('names nobody when the clock has decided', async () => {
    await licenceEnds(one, -1)
    const records = await addedToOne(tick)
    expect(records).toMatchObject([
      { actorType: 'system', after: { state: 'SUSPENDED', decided_by: null } },
    ])
  })
})

describe('INV-21 when the licence has ended, even if no clock runs', () => {
  it('still takes part on the last day', async () => {
    await licenceEnds(one, 0)
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await one.setAside(await patient.reserve(requestId, one))
    expect(await one.profile()).toMatchObject({ participation: 'active' })
    expect((await one.profile()).licenceEndsOn).toMatch(/^\d{4}-\d\d-\d\d$/u)
  })

  it('INV-01 is not asked any more', async () => {
    await licenceEnds(one, -1)
    await patient.ask(medicine)
    expect(await patient.requests()).toMatchObject([{ progress: { asked: 2 } }])
    expect(await one.board()).toEqual([])
    for (const pharmacy of pharmacies) await licenceEnds(pharmacy, -1)
    await patient.longAgo()
    const response = patient.send('/v1/requests', asking(medicine))
    expect(await refusal(response)).toEqual({ status: 409, code: 'no-pharmacy-available' })
  })

  it('cannot answer or change its answer, and its offer is not shown', async () => {
    const requestId = await patient.ask(medicine)
    await licenceEnds(one, -1)
    expect(await refusal(one.tryToAnswer('available'))).toEqual(NOT_ACTIVE)
    await licenceEnds(one, 5)
    await one.answer('available')
    await two.answer('available')
    await licenceEnds(one, -1)
    expect(await refusal(one.tryToChange('unavailable'))).toEqual(NOT_ACTIVE)
    expect(await patient.requests()).toMatchObject([{ offers: [{ pharmacy: { id: two.id } }] }])
    expect(await refusal(reserveAt(requestId, one))).toEqual(NOT_OFFERED)
    expect((await reserveAt(requestId, two)).status).toBe(201)
  })

  it('cannot set aside, decline, call off, refuse or hand over', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    const id = await patient.reserve(requestId, one)
    const path = `${one.path}/reservations/${id}`
    await licenceEnds(one, -1)
    expect(await refusal(one.send(`${path}/confirm`))).toEqual(NOT_ACTIVE)
    expect(await refusal(one.send(`${path}/decline`, { reason: 'other' }))).toEqual(NOT_ACTIVE)
    await licenceEnds(one, 5)
    await one.setAside(id)
    const [{ pickupCode: code } = { pickupCode: null }] = await patient.reservations()
    await licenceEnds(one, -1)
    for (const [end, body] of [
      ['collect', { code }],
      ['refuse', { code, reason: 'other' }],
      ['leave', { code }],
      ['call-off', { reason: 'other' }],
    ] as const) {
      expect(await refusal(one.send(`${path}/${end}`, body))).toEqual(NOT_ACTIVE)
    }
    expect(await one.profile()).toMatchObject({
      participation: 'licence-ended',
      licenceEndsOn: null,
    })
  })
})

describe('FR-PHA-009 the clock', () => {
  it('suspends the pharmacy, ends its reservations, and leaves the others alone', async () => {
    const other = new Patient(server)
    const [requestId, otherRequest] = [await patient.ask(medicine), await other.ask(medicine)]
    for (const pharmacy of [one, two]) {
      for (const { id } of await pharmacy.board()) {
        await pharmacy.tryToAnswer('available', id)
      }
    }
    await patient.reserve(requestId, one)
    await other.reserve(otherRequest, two)
    await licenceEnds(one, -1)
    await tick()
    expect(await patient.ended()).toMatchObject([{ requestId, state: 'stopped' }])
    expect(await other.reservations()).toHaveLength(1)
    expect(await one.profile()).toMatchObject({
      participation: 'licence-ended',
      reason: 'licence-ended',
    })
    const last = (await recordsOf(one)).at(-1)
    expect(last).toMatchObject({
      actorType: 'system',
      before: { state: 'VERIFIED' },
      after: { state: 'SUSPENDED', state_reason: 'LICENCE_EXPIRED' },
    })
  })

  it('does nothing to a pharmacy whose licence was renewed a moment ago', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await patient.reserve(requestId, one)
    await expect(server.app.get(SuspendExpiredHandler).execute(one.id)).rejects.toThrow(
      'a moment ago',
    )
    expect(await patient.reservations()).toHaveLength(1)
    expect(await one.profile()).toMatchObject({ participation: 'active' })
  })

  it('gives the reservations back when somebody was faster than the clock', async () => {
    await reserveAtOne()
    await licenceEnds(one, -1)
    somebodyIsFaster()
    await expect(server.app.get(SuspendExpiredHandler).execute(one.id)).rejects.toThrow(
      'a moment ago',
    )
    expect(await patient.reservations()).toHaveLength(1)
  })

  it('goes on with the next pharmacy when one fails', async () => {
    await licenceEnds(one, -1)
    await licenceEnds(two, -1)
    const handler = server.app.get(SuspendExpiredHandler)
    const suspend = handler.execute.bind(handler)
    vi.spyOn(handler, 'execute').mockImplementation(async (id) => {
      if (id === one.id) throw new Error('Something else is wrong with this one')
      return suspend(id)
    })
    await tick()
    expect(
      (await services.pharmacies.listRegistered()).map(({ state }) => state).slice(0, 3),
    ).toEqual(['VERIFIED', 'SUSPENDED', 'VERIFIED'])
  })

  it('a new licence brings the pharmacy back', async () => {
    await licenceEnds(one, -1)
    await tick()
    await decide(one.number, { to: 'renew', licence: { expiresOn: '2098-12-31' } })
    expect(await one.profile()).toMatchObject({ participation: 'active', reason: null })
  })
})

describe('FR-ADM-004 FR-PHA-010 a suspension', () => {
  const suspend: AskedDecision = { to: 'suspend', reason: 'SAFETY' }

  it('ends the reservations and gives the patients time to choose again', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await two.answer('available')
    await one.setAside(await patient.reserve(requestId, one))
    await run(sql`
      UPDATE discovery.request
      SET submitted_at = submitted_at - interval '55 minutes',
          expires_at = expires_at - interval '55 minutes'
      WHERE id = ${requestId}`)

    expect(await decide(one.number, suspend)).toMatchObject({
      changed: true,
      endedReservations: 1,
      pharmacy: { state: 'SUSPENDED', reason: 'SAFETY' },
    })
    expect(await patient.reservations()).toEqual([])
    expect(await patient.ended()).toMatchObject([{ state: 'stopped', pharmacy: { id: one.id } }])
    expect(await minutesLeft()).toBe(20)
    expect(await patient.requests()).toMatchObject([
      { ended: false, offers: [{ pharmacy: { id: two.id } }] },
    ])
    await patient.reserve(requestId, two)
    // INV-21: the pharmacy stays in the list of the patient, but it does not look open.
    expect(await patient.pharmacies()).toMatchObject([
      { id: two.id, current: { phone: expect.any(String) } },
      { id: one.id, current: null },
    ])
    expect(await patient.read('/v1/reservations/pharmacies')).not.toMatch(/safety|suspend/iu)
    // The patient is told where not to go, but not why.
    expect(await patient.read('/v1/reservations/ended')).not.toMatch(/safety/iu)
    expect(await one.profile()).toMatchObject({ participation: 'suspended', reason: 'safety' })
    expect(await decide(one.number, suspend)).toMatchObject({ changed: false })
  })

  it.each([
    ['in time', 30, { ended: false }],
    ['after its time', 90, { ended: true }],
  ])('of a request that was opened again three times, %s', async (_, minutes, expected) => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await patient.reserve(requestId, one)
    await run(sql`
      UPDATE discovery.request
      SET reopened = 3, submitted_at = submitted_at - make_interval(mins => ${minutes}),
          expires_at = expires_at - make_interval(mins => ${minutes})
      WHERE id = ${requestId}`)
    await server.app.get(EndOverdueRequestsHandler).execute()
    await decide(one.number, suspend)
    expect(await patient.requests()).toMatchObject([expected])
    expect(await patient.ended()).toMatchObject([{ state: 'stopped' }])
  })

  it('is news for whoever sees the offer, and nobody waits for an answer from there', async () => {
    await patient.ask(medicine)
    await one.answer('available')
    const stream = await openStream(`${server.url}/v1/demo/streams?as=patient:${patient.id}`)
    await decide(one.number, suspend)
    await decide(two.number, suspend)
    expect(await stream.next()).toBe('changed')
    stream.close()
    expect(await patient.requests()).toMatchObject([
      { offers: [], progress: { asked: 3, answered: 2 } },
    ])
  })

  it('gives the reservations back when somebody else was faster', async () => {
    await reserveAtOne()
    somebodyIsFaster()
    await expect(decide(one.number, suspend)).rejects.toMatchObject({
      code: 'wrong-state',
      message: 'Somebody else has just changed this pharmacy',
    })
    expect(await patient.reservations()).toHaveLength(1)
    expect(await one.profile()).toMatchObject({ participation: 'active' })
  })

  it('is not undone when the demo starts again', async () => {
    await decide(one.number, suspend)
    await bySystem(server, async () => server.app.get(DemoData).addSamples())
    expect(await one.profile()).toMatchObject({ participation: 'suspended' })
  })

  it('can be tried first, and then changes nothing', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await patient.reserve(requestId, one)
    const before = (await recordsOf(one)).length
    const outcome = await services.decide.execute(administrator, one.number, suspend, {
      store: false,
    })
    expect(outcome).toMatchObject({ endedReservations: 1, pharmacy: { state: 'SUSPENDED' } })
    expect(await patient.reservations()).toHaveLength(1)
    expect(await one.profile()).toMatchObject({ participation: 'active' })
    expect(await recordsOf(one)).toHaveLength(before)
  })

  it('for another reason is not ended by a new licence', async () => {
    await decide(one.number, suspend)
    await decide(one.number, { to: 'renew', licence: { expiresOn: '2098-12-31' } })
    expect(await one.profile()).toMatchObject({ participation: 'suspended' })
    await decide(one.number, { to: 'reinstate' })
    expect(await one.profile()).toMatchObject({ participation: 'active' })
  })

  it('INV-14 is recorded once, with the administrator who is named', async () => {
    const before = (await recordsOf(one)).length
    await decide(one.number, suspend)
    const records = await recordsOf(one)
    expect(records).toHaveLength(before + 1)
    expect(records.at(-1)).toMatchObject({
      actorType: 'operator',
      before: { state: 'VERIFIED' },
      after: { state: 'SUSPENDED', state_reason: 'SAFETY' },
    })
    await expect(services.decide.execute('Nobody', one.number, suspend, store)).rejects.toThrow(
      '0 administrators',
    )
  })
})

describe('FR-PHA-001 FR-ADM-002 a new pharmacy', () => {
  it('INV-18 waits for its check, and its licence belongs to it alone', async () => {
    const { number, state } = await services.register.execute(
      administrator,
      newPharmacy('س 12/3'),
      store,
    )
    expect(state).toBe('PENDING')
    await patient.ask(medicine)
    expect(await patient.requests()).toMatchObject([{ progress: { asked: 3 } }])

    // The same licence, typed on another keyboard.
    const twin = newPharmacy('س-۱۲٣')
    await expect(services.register.execute(administrator, twin, store)).rejects.toMatchObject({
      cause: { constraint: 'inv18_one_licence' },
    })
    await decide(number, { to: 'verify' })
    const later = new Patient(server)
    await later.ask(medicine)
    expect(await later.requests()).toMatchObject([{ progress: { asked: 4 } }])

    // Who has left does not block the number.
    await decide(number, { to: 'deactivate' })
    const next = await services.register.execute(administrator, twin, store)
    await decide(next.number, { to: 'reject', reason: 'LICENCE_PROBLEM' })
    const last = await services.register.execute(administrator, twin, store)
    expect(last).toMatchObject({ state: 'PENDING', hasOwner: false })
    await decide(last.number, { to: 'reject', reason: 'OTHER' })
  })

  it('FR-ADM-003 is not approved by the administrator who has registered it', async () => {
    const { number } = await services.register.execute(administrator, newPharmacy('TWO-1'), store)
    const verify = async (name: string) =>
      services.decide.execute(name, number, { to: 'verify' }, store)
    await expect(verify(administrator)).rejects.toMatchObject({ code: 'forbidden' })
    expect((await verify(COLLEAGUE)).pharmacy.state).toBe('VERIFIED')
    await decide(number, { to: 'deactivate' })
  })

  it('patients read its trade name, and only administrators what is in its papers', async () => {
    const fresh = newPharmacy('NAME-1')
    const { id, number } = await services.register.execute(administrator, fresh, store)
    const url = `${server.url}/v1/pharmacies/${id}/registration`
    const read = async () =>
      pharmacyRegistration.parse(await (await fetch(url, asAdministrator)).json())
    expect(await read()).toMatchObject({
      name: fresh.name,
      participation: 'waiting',
      licence: fresh.licence,
      papers,
    })
    const own = `/v1/pharmacies/${one.id}/registration`
    for (const somebody of [one, patient]) {
      expect(JSON.parse(await somebody.read(own))).toMatchObject({ code: 'forbidden' })
    }
    await decide(number, { to: 'verify' })
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    const text = JSON.stringify(await patient.requests())
    expect(text).toContain('Demo Pharmacy 1')
    for (const secret of ['Demo owner', 'DEMO', 'latitude']) {
      expect(text).not.toContain(secret)
    }
    expect(requestId).toBeDefined()
    await decide(number, { to: 'deactivate' })
  })

  it('FR-PHA-008 gets other papers after they were read, one fact or all of them', async () => {
    const fresh = newPharmacy('MOVE-1')
    const { id, number } = await services.register.execute(administrator, fresh, store)
    await decide(number, { to: 'verify' })
    const { pharmacy } = await decide(number, { to: 'correct', papers: { latitude: 35.6 } })
    expect(pharmacy).toMatchObject({ state: 'VERIFIED', papers: { ...papers, latitude: 35.6 } })
    const swapped = decide(number, { to: 'correct', papers: { latitude: 45, longitude: 35 } })
    await expect(swapped).rejects.toMatchObject({ code: 'request-invalid' })
    const [last] = (await recordsOf({ id })).slice(-1)
    expect(last).toMatchObject({ before: { latitude: 35.56 }, after: { latitude: 35.6 } })
    // FR-AUD-006: who it is stands at the pharmacy, and the record names the number only.
    await decide(number, { to: 'correct', papers: { ownerName: 'Somebody else' } })
    const records = await recordsOf({ id })
    expect(records.at(-1)?.after).toMatchObject({ owner_changed_at: expect.any(String) as string })
    expect(last?.after).not.toHaveProperty('owner_changed_at')
    expect(JSON.stringify(records)).not.toContain('Somebody else')
    await decide(number, { to: 'deactivate' })
  })

  it('refuses a licence that has ended', async () => {
    const old = newPharmacy('OLD-1')
    const ended = { ...old, licence: { ...old.licence, expiresOn: '2020-01-01' } }
    await expect(services.register.execute(administrator, ended, store)).rejects.toThrow(
      'already ended',
    )
  })
})

describe('what the database refuses by itself', () => {
  it('INV-18 a licence changes only after a new check', async () => {
    expect(await refused(update(sql`licence_expires_on = '2098-01-01'`))).toContain('INV-18')
    expect(await refused(update(sql`licence_no = 'X-1'`))).toContain('INV-18')
  })

  it.each([
    ['legal name', sql`legal_name = 'Another'`],
    ['pharmacist', sql`owner_name = 'Another'`],
    ['number in the syndicate', sql`syndicate_no = 'Another'`],
    ['district', sql`district = 'Another'`],
    ['place', sql`latitude = 35.1`],
    [
      'papers, which disappear',
      sql`legal_name = NULL, owner_name = NULL, syndicate_no = NULL,
      district = NULL, latitude = NULL, longitude = NULL`,
    ],
  ])('INV-18 another %s needs a new check', async (_, values) => {
    expect(await refused(update(values))).toContain('INV-18')
  })

  it('INV-14 nobody can write that the pharmacist has changed when that is not so', async () => {
    const before = await changedAt()
    expect(await refused(update(sql`owner_changed_at = '2099-01-01'`))).toBe('accepted')
    expect(await changedAt()).toEqual(before)
  })

  it('FR-PHA-001 papers are complete, and every language has a name', async () => {
    const checked = async (values: SQL): Promise<string> =>
      refused(sql`
        WITH checked AS (SELECT set_config('dawa.licence_checked', 'yes', true))
        UPDATE pharmacy.pharmacy SET ${values} FROM checked WHERE id = ${one.id}`)
    expect(await checked(sql`district = NULL`)).toContain('pharmacy_papers_whole_check')
    expect(await checked(sql`legal_name = ' '`)).toContain('pharmacy_papers_text_check')
    expect(await checked(sql`latitude = 91`)).toContain('pharmacy_place_check')
    expect(await refused(update(sql`trade_name_ar = ' '`))).toContain('pharmacy_trade_name_check')
    const long = 'x'.repeat(81)
    expect(await refused(update(sql`trade_name_en = ${long}`))).toContain(
      'pharmacy_trade_name_check',
    )
  })

  it('DR-01 INV-21 nobody is checked without a legal name and a pharmacist', async () => {
    const message = await refused(sql`
      WITH added AS (
        INSERT INTO pharmacy.pharmacy
          (number, trade_name_ckb, trade_name_ar, trade_name_en, address_ckb, address_ar,
           address_en, phone, licence_no, licence_authority, licence_expires_on)
        VALUES (98, 'x', 'x', 'x', 'x', 'x', 'x', '0', 'X-98', 'X', '2099-01-01')
        RETURNING id)
      SELECT id FROM added`)
    expect(message).toBe('accepted')
    expect(
      await refused(sql`UPDATE pharmacy.pharmacy SET state = 'VERIFIED' WHERE number = 98`),
    ).toContain('no legal name')
    await expect(decide(98, { to: 'verify' })).rejects.toThrow('without a legal name')
    await decide(98, { to: 'reject', reason: 'OTHER' })
  })

  it('INV-21 nobody starts as checked, and no state is skipped', async () => {
    expect(
      await refused(sql`
        INSERT INTO pharmacy.pharmacy
          (number, trade_name_ckb, trade_name_ar, trade_name_en, address_ckb, address_ar,
           address_en, phone, state, licence_no, licence_authority, licence_expires_on)
        SELECT 99, trade_name_ckb, trade_name_ar, trade_name_en, address_ckb, address_ar, address_en, phone, 'VERIFIED',
          'X-2', 'X', '2099-01-01'
        FROM pharmacy.pharmacy WHERE id = ${one.id}`),
    ).toContain('INV-21')
    expect(await refused(update(sql`state = 'PENDING'`))).toContain('INV-08')
    expect(await refused(update(sql`state = 'SUSPENDED'`))).toContain('pharmacy_reason_needed')
  })

  it('INV-01 INV-21 INV-28 an inactive pharmacy is not asked, answers nothing, holds nothing', async () => {
    const requestId = await patient.ask(medicine)
    await two.answer('available')
    await licenceEnds(one, -1)
    await licenceEnds(two, -1)
    expect(
      await refused(sql`
        INSERT INTO discovery.broadcast (request_id, pharmacy_id, answer_until)
        VALUES (${requestId}, ${one.id}, now())`),
    ).toContain('INV-01')
    expect(
      await refused(sql`
        INSERT INTO discovery.response
          (request_id, request_line_id, pharmacy_id, status, product_id, quantity, answered_by)
        SELECT request_id, id, ${one.id}, 'AVAILABLE', product_id, quantity, ${memberOf(one)}
        FROM discovery.request_line WHERE request_id = ${requestId}`),
    ).toContain('INV-21')
    expect(
      await refused(sql`
        INSERT INTO reservation.reservation
          (request_id, patient_id, pharmacy_id, pickup_code, confirm_by, param_version)
        VALUES (${requestId}, ${patient.id}, ${two.id}, 'ZZZZZZ', now(), 1)`),
    ).toContain('INV-28')
  })

  it('INV-21 a pharmacy with open reservations cannot leave, and cannot serve them late', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    const id = await patient.reserve(requestId, one)
    expect(await refused(update(sql`state = 'SUSPENDED', state_reason = 'OTHER'`))).toContain(
      'still has reservations',
    )
    await licenceEnds(one, -1)
    expect(
      await refused(sql`
        UPDATE reservation.reservation
        SET state = 'CONFIRMED', confirmed_at = now(), expires_at = now() + interval '1 hour',
          confirmed_by = ${memberOf(one)}
        WHERE id = ${id}`),
    ).toContain('INV-21')
  })
})

describe('INV-01 INV-21 INV-28 if the application forgets to look', () => {
  it('the database refuses, and the answer is the same', async () => {
    const requestId = await patient.ask(medicine)
    await two.answer('available')
    const path = await one.answerPath()
    const body = await one.answerBody('available')
    const directory = server.app.get(PharmacyDirectory)
    const known = await directory.listAskable(new Date())
    await licenceEnds(one, -1)
    await licenceEnds(two, -1)
    vi.spyOn(directory, 'lockActive').mockResolvedValue(true)
    vi.spyOn(directory, 'listAskable').mockResolvedValue(known)
    const answer = one.send(path, body)
    expect(await refusal(answer)).toEqual(NOT_ACTIVE)
    expect(await refusal(reserveAt(requestId, two))).toEqual(NOT_OFFERED)
    await patient.longAgo()
    const ask = patient.send('/v1/requests', asking(medicine))
    expect(await refusal(ask)).toEqual({ status: 409, code: 'no-pharmacy-available' })
  })
})

describe('SAD 10.5 a transaction at a bad moment', () => {
  it.each(['40001', '40P01'])('%s: starts again, and is recorded once', async (code) => {
    const before = (await recordsOf(one)).length
    let tries = 0
    await bySystem(server, async () => {
      tries += 1
      await run(
        sql`UPDATE pharmacy.pharmacy SET address_en = address_en || '.' WHERE id = ${one.id}`,
      )
      if (tries < 4) throw badMoment(code)
    })
    expect(tries).toBe(4)
    expect(await recordsOf(one)).toHaveLength(before + 1)
  })

  it('gives up after three more tries, and never repeats another error', async () => {
    for (const [code, expected] of [
      ['40001', 4],
      ['23505', 1],
    ] as const) {
      let tries = 0
      const work = server.database.transaction(async () => {
        tries += 1
        throw badMoment(code)
      })
      await expect(work).rejects.toThrow(code)
      expect(tries).toBe(expected)
    }
  })
})

describe('the command pnpm pharmacy', () => {
  const as = ['--as', COLLEAGUE]

  it('does nothing without --yes', async () => {
    const suspend = ['suspend', '1', ...as, '--reason', 'safety']
    expect(await command(...suspend)).toContain('Nothing was changed')
    expect(await command('list')).toContain('Pharmacy 1 (Demo Pharmacy 1): VERIFIED')
    expect(await command(...suspend, '--yes')).toContain('Done')
    expect(await command('list')).toContain('Pharmacy 1 (Demo Pharmacy 1): SUSPENDED (SAFETY)')
    expect(await command(...suspend, '--yes')).toContain('so already')
    await command('reinstate', '1', ...as, '--yes')
  })

  it.each([
    ['nothing', []],
    ['no name', ['verify', '1']],
    ['no reason', ['suspend', '1', ...as]],
    ['an unknown reason', ['suspend', '1', ...as, '--reason', 'licence-expired']],
    ['no number', ['verify', ...as]],
    ['a wrong date', ['renew', '1', ...as, '--expires', '31.12.2027']],
    ['an option of another command', ['verify', '1', ...as, '--reason', 'other']],
    ['two numbers', ['verify', '1', '2', ...as]],
  ])('refuses %s, and says how it is used', (_, args) => {
    expect(() => readCommand(args)).toThrow('Usage: pnpm pharmacy')
  })

  it('FR-PHA-001 registers with everything that stands in the papers, and corrects it', async () => {
    const all = {
      'licence': 'CMD-1',
      'authority': 'Example authority',
      'expires': '2099-12-31',
      'phone': '+964 000 000 0009',
      'opens': '00:00',
      'closes': '00:00',
      'name-ckb': 'دەرمانخانەی نموونە',
      'name-ar': 'صيدلية المثال',
      'name-en': 'Example Pharmacy',
      'address-ckb': 'نموونە',
      'address-ar': 'مثال',
      'address-en': 'Example',
      'legal-name': 'Example Ltd',
      'owner': 'Example pharmacist',
      'syndicate': 'S-1',
      'district': 'Example district',
      'place': '35.56, 45.43',
    }
    const args = Object.entries(all).flatMap(([name, value]) => [`--${name}`, value])
    const text = await command('register', ...as, ...args)
    expect(text).toContain('Called Example Pharmacy')
    expect(text).toContain(
      'In its papers: Example Ltd, pharmacist Example pharmacist, syndicate S-1',
    )
    expect(text).toContain('In Example district, at 35.56,45.43')
    expect(text).toContain('Nothing was changed')
    expect(text).not.toContain('the same name')
    const same = await command('register', ...as, ...args, '--name-ar', 'الصيدلية التجريبية 2')
    expect(same).toContain('Pharmacy 2 has the same name')
    // Refused ones do not count, and nobody is their own namesake. The checker reads it too.
    const stored = await command(
      'register',
      ...as,
      ...args,
      '--name-en',
      'DEMO  pharmacy 2',
      '--yes',
    )
    expect(stored.match(/has the same name/gu)).toHaveLength(1)
    const number = /^Pharmacy (?<number>\d+)/u.exec(stored)?.groups?.['number'] ?? ''
    expect(await command('verify', number, '--as', administrator)).toContain(
      'Pharmacy 2 has the same name',
    )
    await command('reject', number, ...as, '--reason', 'other', '--yes')
    expect(await command('register', ...as, ...args)).not.toContain('the same name')
    expect(await command('correct', '1', ...as, '--place', '31.5,42')).toContain('at 31.5,42')
    for (const place of ['35.56', 'here', '35.56 45.43', '35,56,45,43']) {
      expect(() => readCommand(['correct', '1', ...as, '--place', place])).toThrow(
        '35.5600,45.4300',
      )
    }
    expect(() => readCommand(['correct', '1', ...as])).toThrow('Say what was wrong')
    const long = ['--district', 'x'.repeat(201)]
    expect(() => readCommand(['correct', '1', ...as, ...long])).toThrow('district')
  })

  it('says in plain words that a licence is taken', async () => {
    const twice = command('renew', '1', ...as, '--expires', '2099-01-01', '--licence', 'demo 2')
    await expect(twice).rejects.toSatisfy(
      (error) => explain(error) === 'Another pharmacy has this licence',
    )
  })
})
