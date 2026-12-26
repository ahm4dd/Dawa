import { auditRecord } from '@dawa/database/audit'
import { sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { RequestService } from '@/modules/discovery/index.js'
import { LicenceClock } from '@/modules/pharmacy/application/licence-clock.js'
import { LicenceService } from '@/modules/pharmacy/index.js'

import { memberOf, Patient, refusal, sampleData } from './people.js'
import { bySystem, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { AskedDecision, NewPharmacy } from '@/modules/pharmacy/index.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

const NOT_ACTIVE = { status: 409, code: 'pharmacy-not-active' }
const NOT_OFFERED = { status: 409, code: 'not-offered' }
const store = { store: true }

let server: TestServer
let medicine: Medicine
let pharmacies: Pharmacy[]
let one: Pharmacy
let two: Pharmacy
let patient: Patient
let licences: LicenceService
let administrator: string

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  medicine = sample.medicines[0] as Medicine
  ;({ pharmacies } = sample)
  ;[one, two] = sample.pharmacies
  licences = server.app.get(LicenceService)
  const { rows } = await run(sql`SELECT name FROM identity.account WHERE kind = 'admin'`)
  administrator = String(rows[0]?.['name'])
})
beforeEach(async () => {
  await resetDemo(server.url)
  patient = new Patient(server)
})
/** Every test starts with three pharmacies that take part. */
afterEach(async () => {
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
  licences.decide(administrator, number, asked, store)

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

const reserveAt = async (requestId: string, pharmacy: Pharmacy) =>
  patient.send('/v1/reservations', { requestId, pharmacyId: pharmacy.id })

const minutesLeft = async (): Promise<number> => {
  const [own] = await patient.requests()
  return Math.round((Date.parse(own?.expiresAt ?? '') - Date.now()) / 60_000)
}

const newPharmacy = (number: string): NewPharmacy => ({
  licence: { number, authority: 'Example authority', expiresOn: '2099-12-31' },
  addressCkb: 'نموونە',
  addressAr: 'مثال',
  addressEn: 'Example',
  opensAt: '08:00',
  closesAt: '20:00',
  phone: '+964 000 000 0009',
})

const recordsOf = async (pharmacy: { id: string }) =>
  server.database.current
    .select()
    .from(auditRecord)
    .where(sql`${auditRecord.entityId} = ${pharmacy.id}`)
    .orderBy(auditRecord.seq)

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
    const response = patient.send('/v1/requests', { medicineId: medicine.id, packs: 1 })
    expect(await refusal(response)).toEqual({ status: 409, code: 'no-pharmacy-available' })
  })

  it('cannot answer or change its answer, and its offer is not shown', async () => {
    const requestId = await patient.ask(medicine)
    const [entry] = await one.board()
    await licenceEnds(one, -1)
    const path = `${one.path}/broadcasts/${entry?.id}/responses`
    expect(await refusal(one.send(path, { answer: 'available' }))).toEqual(NOT_ACTIVE)
    await licenceEnds(one, 5)
    await one.answer('available')
    await two.answer('available')
    await licenceEnds(one, -1)
    expect(await refusal(one.send(`${path}/change`, { answer: 'unavailable' }))).toEqual(NOT_ACTIVE)
    expect(await patient.requests()).toMatchObject([{ offers: [{ pharmacy: { id: two.id } }] }])
    expect(await refusal(reserveAt(requestId, one))).toEqual(NOT_OFFERED)
    expect((await reserveAt(requestId, two)).status).toBe(201)
  })

  it('cannot set aside, decline or hand over', async () => {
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
    expect(await refusal(one.send(`${path}/collect`, { code }))).toEqual(NOT_ACTIVE)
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
        await pharmacy.send(`${pharmacy.path}/broadcasts/${id}/responses`, { answer: 'available' })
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
    await expect(licences.suspendExpired(one.id)).rejects.toThrow('a moment ago')
    expect(await patient.reservations()).toHaveLength(1)
    expect(await one.profile()).toMatchObject({ participation: 'active' })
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
    await server.app.get(RequestService).endOverdue()
    await decide(one.number, suspend)
    expect(await patient.requests()).toMatchObject([expected])
    expect(await patient.ended()).toMatchObject([{ state: 'stopped' }])
  })

  it('can be tried first, and then changes nothing', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await patient.reserve(requestId, one)
    const before = (await recordsOf(one)).length
    const outcome = await licences.decide(administrator, one.number, suspend, { store: false })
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
    await expect(licences.decide('Nobody', one.number, suspend, store)).rejects.toThrow(
      '0 administrators',
    )
  })
})

describe('FR-PHA-001 FR-ADM-002 a new pharmacy', () => {
  it('INV-18 waits for its check, and its licence belongs to it alone', async () => {
    const { number, state } = await licences.register(administrator, newPharmacy('س 12/3'), store)
    expect(state).toBe('PENDING')
    await patient.ask(medicine)
    expect(await patient.requests()).toMatchObject([{ progress: { asked: 3 } }])

    // The same licence, typed on another keyboard.
    const twin = newPharmacy('س-۱۲٣')
    await expect(licences.register(administrator, twin, store)).rejects.toMatchObject({
      cause: { constraint: 'inv18_one_licence' },
    })
    await decide(number, { to: 'verify' })
    const later = new Patient(server)
    await later.ask(medicine)
    expect(await later.requests()).toMatchObject([{ progress: { asked: 4 } }])

    // Who has left does not block the number.
    await decide(number, { to: 'deactivate' })
    const next = await licences.register(administrator, twin, store)
    await decide(next.number, { to: 'reject', reason: 'LICENCE_PROBLEM' })
    const last = await licences.register(administrator, twin, store)
    expect(last).toMatchObject({ state: 'PENDING', hasOwner: false })
    await decide(last.number, { to: 'reject', reason: 'OTHER' })
  })

  it('refuses a licence that has ended', async () => {
    const old = newPharmacy('OLD-1')
    const ended = { ...old, licence: { ...old.licence, expiresOn: '2020-01-01' } }
    await expect(licences.register(administrator, ended, store)).rejects.toThrow('already ended')
  })
})

describe('what the database refuses by itself', () => {
  it('INV-18 a licence changes only after a new check', async () => {
    expect(await refused(update(sql`licence_expires_on = '2098-01-01'`))).toContain('INV-18')
    expect(await refused(update(sql`licence_no = 'X-1'`))).toContain('INV-18')
  })

  it('INV-21 nobody starts as checked, and no state is skipped', async () => {
    expect(
      await refused(sql`
        INSERT INTO pharmacy.pharmacy
          (number, address_ckb, address_ar, address_en, opens_at, closes_at, phone, state,
           licence_no, licence_authority, licence_expires_on)
        SELECT 99, address_ckb, address_ar, address_en, opens_at, closes_at, phone, 'VERIFIED',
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
        INSERT INTO discovery.response (request_id, request_line_id, pharmacy_id, status, answered_by)
        SELECT request_id, id, ${one.id}, 'AVAILABLE', ${memberOf(one)}
        FROM discovery.request_line WHERE request_id = ${requestId}`),
    ).toContain('INV-21')
    expect(
      await refused(sql`
        INSERT INTO reservation.reservation
          (request_id, patient_id, pharmacy_id, pickup_code, confirm_by)
        VALUES (${requestId}, ${patient.id}, ${two.id}, 'ZZZZZZ', now())`),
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
