import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { openDatabase } from '@dawa/database'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { ActingContext } from '@/app/audit/acting.js'
import { servicesOf } from '@/cli/pharmacy-command.js'
import { RequestReservations } from '@/modules/discovery/index.js'
import { ChangeHoursHandler } from '@/modules/pharmacy/application/commands/change-hours.handler.js'
import { HoursViews } from '@/modules/pharmacy/index.js'
import { ReservationClock } from '@/modules/reservation/interface/jobs/reservation-clock.js'

import { Patient, refusal, sampleData } from './people.js'
import { createStore, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { Store, TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'
import type { Database } from '@dawa/database'

const MIGRATIONS = fileURLToPath(
  new URL('../../../../packages/database/migrations', import.meta.url),
)
const PATIENT = 'aaaaaaaa-0000-4000-8000-000000000001'
const id = (last: number): string => `bbbbbbbb-0000-4000-8000-${String(last).padStart(12, '0')}`

let server: TestServer
let medicines: Medicine[]
let one: Pharmacy
let patient: Patient

/** The database as it was after the first `count` migrations. */
async function openOldVersion(store: Store, count: number): Promise<Database> {
  const migrationsFolder = await mkdtemp(join(tmpdir(), 'dawa-migrations-'))
  await cp(MIGRATIONS, migrationsFolder, { recursive: true })
  const journalFile = join(migrationsFolder, 'meta/_journal.json')
  const journal = JSON.parse(await readFile(journalFile, 'utf8')) as { entries: unknown[] }
  const entries = journal.entries.slice(0, count)
  await writeFile(journalFile, JSON.stringify({ ...journal, entries }))
  const database = await openDatabase({ ...store, migrationsFolder })
  await rm(migrationsFolder, { recursive: true, force: true })
  return database
}

/** Fills a database as the version before migration 0002 left it, then starts the new version on it. */
beforeAll(async () => {
  const store = await createStore()
  const old = await openOldVersion(store, 2)
  const run = async (query: ReturnType<typeof sql>): Promise<void> => {
    await old.current.execute(query)
  }
  await run(sql`
    INSERT INTO catalogue.product (id, position, name, strength, form) VALUES
      (${id(1)}, 0, 'Insulin glargine', '100 units/ml', 'pen'),
      (${id(2)}, 1, 'Salbutamol', '100 mcg', 'inhaler')`)
  await run(sql`
    INSERT INTO pharmacy.pharmacy (id, number) VALUES (${id(11)}, 1), (${id(12)}, 2), (${id(13)}, 3)`)
  // Three requests: one waits for a reservation, one is confirmed, one is collected.
  for (const [index, state] of (['OPEN', 'CONFIRMED', 'COLLECTED'] as const).entries()) {
    const [request, line, answer, reservation] = [20, 30, 40, 50].map((base) => id(base + index))
    await run(sql`
      INSERT INTO discovery.request (id, patient_id, created_at)
      VALUES (${request}, ${PATIENT}, now() - ${`${index} minutes`}::interval)`)
    await run(sql`
      INSERT INTO discovery.request_line (id, request_id, product_id, quantity)
      VALUES (${line}, ${request}, ${id(1)}, 2)`)
    await run(sql`
      INSERT INTO discovery.broadcast (request_id, pharmacy_id, created_at, answer_until)
      SELECT ${request}, p.id, now() - ${`${index} minutes`}::interval, now()
      FROM pharmacy.pharmacy p`)
    await run(sql`
      UPDATE discovery.request
      SET state = 'OPEN', submitted_at = now(), expires_at = now() + interval '1 hour'
      WHERE id = ${request}`)
    await run(sql`
      INSERT INTO discovery.response (id, request_id, request_line_id, pharmacy_id, status, quantity)
      VALUES (${answer}, ${request}, ${line}, ${id(11)}, 'AVAILABLE', 2)`)
    if (state === 'OPEN') continue
    await run(sql`UPDATE discovery.request SET state = 'SATISFIED' WHERE id = ${request}`)
    await run(sql`
      INSERT INTO reservation.reservation
        (id, request_id, patient_id, pharmacy_id, pickup_code, confirm_by)
      VALUES (${reservation}, ${request}, ${PATIENT}, ${id(11)}, ${`AAAAA${index + 2}`}, now())`)
    await run(sql`
      INSERT INTO reservation.reservation_line
        (reservation_id, request_id, request_line_id, response_id, product_id, quantity)
      VALUES (${reservation}, ${request}, ${line}, ${answer}, ${id(1)}, 2)`)
    await run(sql`
      UPDATE reservation.reservation
      SET state = 'CONFIRMED', confirmed_at = now(), expires_at = now() + interval '2 hours'
      WHERE id = ${reservation}`)
    if (state === 'CONFIRMED') continue
    await run(sql`
      UPDATE reservation.reservation SET state = 'COLLECTED', collected_at = now()
      WHERE id = ${reservation}`)
  }
  await old.close()

  server = await startServer(store)
  const sample = await sampleData(server)
  ;({ medicines } = sample)
  ;[one] = sample.pharmacies
  patient = new Patient(server, PATIENT)
})
afterAll(async () => server.stop())

describe('migrations on a database that is already in use', () => {
  it('keeps every request, answer and reservation', async () => {
    expect(await patient.requests()).toMatchObject(
      [20, 21, 22].map((request) => ({
        id: id(request),
        reference: expect.stringMatching(/^R-[A-HJKMNP-Z2-9]{5}$/u),
        lines: [{ medicine: { id: id(1), name: 'Insulin glargine' }, packs: 2 }],
        progress: { asked: 3, answered: 1 },
        offers: [{ pharmacy: { id: id(11) } }],
        closed: false,
      })),
    )
    const reservations = await patient.reservations()
    expect(reservations).toHaveLength(2)
    expect(reservations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: id(51), state: 'confirmed', pickupCode: 'AAAAA3' }),
        expect.objectContaining({ id: id(52), state: 'collected', pickupCode: null }),
      ]),
    )
    expect(await one.board()).toHaveLength(3)
  })

  it('offers only medicines with a source, and keeps the old ones for old requests', async () => {
    expect(medicines.map((medicine) => medicine.id)).not.toContain(id(1))
    const response = await patient.send('/v1/requests', {
      lines: [{ medicineId: id(1), packs: 1 }],
    })
    expect(await refusal(response)).toEqual({ status: 404, code: 'not-found' })
  })

  it('keeps the pharmacies and fills in what is new', async () => {
    expect(one.id).toBe(id(11))
    const { phone, address, openings, pause } = await one.profile()
    expect({ phone, openings, pause }).toEqual({
      phone: '+964 000 000 0001',
      // A sample can be asked at any time. The hours of the others come along, see below.
      openings: [{ from: null, until: null }],
      pause: null,
    })
    for (const text of Object.values(address)) expect(text).not.toBe('')
  })

  it('lets old requests and reservations use the new changes', async () => {
    await patient.cancel(id(51))
    expect(await patient.ended()).toMatchObject([{ id: id(51), state: 'cancelled' }])
    await patient.close(id(21))
    // Version 1 of the parameters holds the values that were constants before (INV-06).
    const versions = await server.database.current.execute(sql`
      SELECT DISTINCT r.param_version AS request, v.param_version AS reservation, r.reopened
      FROM discovery.request r LEFT JOIN reservation.reservation v ON v.request_id = r.id
      WHERE r.id <> ${id(20)}`)
    expect((versions as unknown as { rows: unknown[] }).rows).toEqual([
      { request: 1, reservation: 1, reopened: 0 },
    ])
    await one.decline(await patient.reserve(id(20), one), 'other')
    expect(await patient.ended()).toMatchObject([{ requestId: id(20) }, { id: id(51) }])
    await one.pause(15)
    expect(await patient.requests()).toMatchObject([{}, { closed: true }, { closed: false }])
  })
})

const everyDay = (opensAt: string, closesAt: string) =>
  Array.from({ length: 7 }, () => [{ opensAt, closesAt }])

it('migration 0008 keeps the hours of a pharmacy for every weekday, and opens the samples', async () => {
  const store = await createStore()
  const old = await openOldVersion(store, 8)
  await old.transaction(async () => {
    // Without the triggers, which would ask who does this.
    await old.current.execute(sql`SET LOCAL session_replication_role = replica`)
    for (const [number, licence] of [
      [1, 'DEMO-1'],
      [9, 'A-9'],
    ]) {
      await old.current.execute(sql`
        INSERT INTO pharmacy.pharmacy (number, address_ckb, address_ar, address_en, phone, opens_at,
          closes_at, state, licence_no, licence_authority, licence_expires_on)
        VALUES (${number}, 'x', 'x', 'x', '0', '09:00', '21:00', 'VERIFIED', ${licence}, 'x', '2099-12-31')`)
    }
  })
  await old.close()

  const upgraded = await startServer(store)
  const weekOf = async (number: number) =>
    (await upgraded.app.get(HoursViews).show(number)).schedule.week
  expect(await weekOf(9)).toEqual(everyDay('09:00', '21:00'))
  expect(await weekOf(1)).toEqual(everyDay('00:00', '00:00'))
  await upgraded.stop()
})

it('migration 0013 gives old requests a place and a reference, and knows what was shown', async () => {
  const store = await createStore()
  const old = await openOldVersion(store, 13)
  await old.transaction(async () => {
    const { current } = old
    await current.execute(sql`
      INSERT INTO catalogue.product
        (id, code, name, strength, route, official_form, form, source, controlled, status,
          family, title)
      VALUES (${id(1)}, 'E', 'Example', '1 mg', 'Oral', 'Tablet', 'tablet', 'x', false, 'active',
        '= x', 'Example')`)
    // Without the triggers, which would ask who does this and whether it is in time.
    await current.execute(sql`SET LOCAL session_replication_role = replica`)
    for (const last of [21, 22]) {
      await current.execute(sql`
        INSERT INTO discovery.request (id, patient_id, param_version, state, submitted_at, expires_at)
        VALUES (${id(last)}, ${PATIENT}, 1, 'OPEN', now(), now() + interval '1 hour')`)
      await current.execute(sql`
        INSERT INTO discovery.request_line (id, request_id, product_id, quantity)
        VALUES (${id(last + 10)}, ${id(last)}, ${id(1)}, 1)`)
    }
    // Pharmacies 1 to 7 have it and 8 does not. Pharmacy 2 has taken it back.
    for (const number of [1, 2, 3, 4, 5, 6, 7, 8]) {
      await current.execute(sql`
        INSERT INTO discovery.broadcast (request_id, pharmacy_id, answer_until)
        VALUES (${id(21)}, ${id(number)}, now())`)
      await current.execute(sql`
        INSERT INTO discovery.response
          (id, request_id, request_line_id, pharmacy_id, status, quantity, created_at, superseded_at)
        VALUES (${id(40 + number)}, ${id(21)}, ${id(31)}, ${id(number)},
          ${number === 8 ? 'UNAVAILABLE' : 'AVAILABLE'}, ${number === 8 ? null : 1},
          now() + make_interval(secs => ${number}),
          ${number === 2 ? sql`now() + interval '1 minute'` : null})`)
    }
  })
  await old.close()

  const upgraded = await openDatabase({ ...store })
  const rows = async <T>(query: ReturnType<typeof sql>): Promise<T[]> =>
    ((await upgraded.current.execute(query)) as unknown as { rows: T[] }).rows
  const references = await rows<{ public_ref: string }>(
    sql`SELECT public_ref FROM discovery.request`,
  )
  expect(new Set(references.map(({ public_ref: reference }) => reference)).size).toBe(2)
  expect(await rows(sql`SELECT DISTINCT position FROM discovery.request_line`)).toEqual([
    { position: 1 },
  ])
  // The five oldest were shown until now, and so was the one that was taken back.
  expect(
    await rows(sql`
      SELECT id FROM discovery.response WHERE shown_at = created_at ORDER BY created_at`),
  ).toEqual([41, 42, 43, 44, 45].map((last) => ({ id: id(last) })))
  expect(
    await rows(sql`SELECT id FROM discovery.response WHERE shown_at IS NOT NULL`),
  ).toHaveLength(5)
  await upgraded.close()
})

const recordsIn = async (database: Database, entity: string) =>
  (
    (await database.current.execute(sql`
      SELECT * FROM audit.record WHERE entity_id = ${entity} ORDER BY seq`)) as unknown as {
      rows: Record<string, unknown>[]
    }
  ).rows

it('FR-AUD-002 migration 0015 leaves old records alone, and names who decides from now on', async () => {
  const [administrator, pharmacy, request] = [id(1), id(11), id(21)]
  const store = await createStore()
  const old = await openOldVersion(store, 15)
  await old.transaction(async () => {
    const { current } = old
    await current.execute(sql`
      SELECT audit.act_as('operator', NULL, NULL, 'command', gen_random_uuid())`)
    await current.execute(sql`
      INSERT INTO identity.account (id, kind, name, is_demo)
      VALUES (${administrator}, 'admin', 'Example', true)`)
    await current.execute(sql`
      INSERT INTO pharmacy.pharmacy (id, number, address_ckb, address_ar, address_en, phone,
        licence_no, licence_authority, licence_expires_on, decided_by, hours_changed_by,
        hours_changed_at)
      VALUES (${pharmacy}, 9, 'x', 'x', 'x', '0', 'A-9', 'x', '2099-12-31',
        ${administrator}, ${administrator}, now())`)
    // The old version did not write down who did this.
    for (const [state, reason] of [
      ['VERIFIED', null],
      ['SUSPENDED', 'OTHER'],
    ]) {
      await current.execute(sql`
        UPDATE pharmacy.pharmacy SET state = ${state}, state_reason = ${reason},
          decided_by = ${administrator} WHERE id = ${pharmacy}`)
    }
    // Its time is over, its reservation was cancelled, and nobody has looked at it since.
    await current.execute(sql`SET LOCAL session_replication_role = replica`)
    await current.execute(sql`
      INSERT INTO discovery.request
        (id, patient_id, param_version, state, submitted_at, expires_at, public_ref)
      VALUES (${request}, ${PATIENT}, 1, 'OPEN', now() - interval '2 hours', now(), 'R-AAAAA')`)
    await current.execute(sql`
      INSERT INTO reservation.reservation
        (id, request_id, patient_id, pharmacy_id, pickup_code, confirm_by, param_version, state,
          ended_at)
      VALUES (${id(51)}, ${request}, ${PATIENT}, ${pharmacy}, 'AAAAA3', now(), 1, 'CANCELLED_BY_PATIENT',
        now())`)
  })
  const before = await recordsIn(old, pharmacy)
  expect(before.at(-1)?.['after']).toEqual({ state: 'SUSPENDED', state_reason: 'OTHER' })
  await old.close()

  const upgraded = await startServer(store)
  const { app, database } = upgraded
  expect(await recordsIn(database, pharmacy)).toEqual(before)

  await servicesOf(app).decide.execute('Example', 9, { to: 'reinstate' }, { store: true })
  const hours = [{ opensAt: '09:00', closesAt: '21:00' }]
  await app.get(ChangeHoursHandler).execute('Example', 9, { weekdays: [5], hours }, { store: true })
  const added = (await recordsIn(database, pharmacy)).slice(before.length)
  expect(added).toMatchObject([
    { actor_type: 'operator', after: { state: 'VERIFIED', decided_by: administrator } },
    { actor_type: 'operator', after: { hours_changed_by: administrator } },
  ])

  await app.get(ActingContext).asOperator(async () =>
    database.transaction(async () => {
      await app.get(RequestReservations).lock(request)
    }),
  )
  expect(await recordsIn(database, request)).toMatchObject([
    { actor_type: 'system', before: { state: 'OPEN' }, after: { state: 'CLOSED' } },
  ])
  await upgraded.stop()
})

it('FR-RES-010 FR-RES-015 migration 0019 ends what was over long ago, and leaves the rest', async () => {
  const store = await createStore()
  const old = await openOldVersion(store, 19)
  const all = [
    { place: 0, state: 'PENDING_CONFIRMATION', minutes: -3000 },
    { place: 1, state: 'CONFIRMED', minutes: -3000 },
    { place: 2, state: 'CONFIRMED', minutes: 90 },
  ] as const
  await old.transaction(async () => {
    const { current } = old
    await current.execute(sql`
      SELECT audit.act_as('system', NULL, NULL, 'system', gen_random_uuid())`)
    // Only what this test is about. The clock looks at reservations and their requests.
    await current.execute(sql`SET LOCAL session_replication_role = replica`)
    for (const { place, state, minutes } of all) {
      const end = sql`now() + make_interval(mins => ${minutes})`
      await current.execute(sql`
        INSERT INTO discovery.request
          (id, patient_id, param_version, state, created_at, submitted_at, expires_at, public_ref)
        VALUES (${id(20 + place)}, ${PATIENT}, 1, 'HOLDING', ${end} - interval '4 hours',
          ${end} - interval '4 hours', ${end} - interval '1 hour', ${`R-AAAA${'ABC'[place]}`})`)
      await current.execute(sql`
        INSERT INTO reservation.reservation
          (id, request_id, patient_id, pharmacy_id, pickup_code, param_version, state, created_at,
            confirm_by, confirmed_at, expires_at)
        VALUES (${id(50 + place)}, ${id(20 + place)}, ${PATIENT}, ${id(11)}, ${`AAAAA${place + 2}`},
          1, ${state}, ${end} - interval '3 hours',
          CASE ${state} WHEN 'CONFIRMED' THEN ${end} - interval '2 hours' ELSE ${end} END,
          CASE ${state} WHEN 'CONFIRMED' THEN ${end} - interval '2 hours' END,
          CASE ${state} WHEN 'CONFIRMED' THEN ${end} END)`)
      await current.execute(sql`
        INSERT INTO discovery.request_line (id, request_id, product_id, quantity, position)
        VALUES (${id(30 + place)}, ${id(20 + place)}, ${id(1)}, 1, 1)`)
      await current.execute(sql`
        INSERT INTO reservation.reservation_line
          (reservation_id, request_id, request_line_id, response_id, product_id, quantity)
        VALUES (${id(50 + place)}, ${id(20 + place)}, ${id(30 + place)}, ${id(40 + place)},
          ${id(1)}, 1)`)
    }
  })
  await old.close()

  const upgraded = await startServer(store)
  await (upgraded.app.get(ReservationClock) as unknown as { round(): Promise<void> }).round()
  const { rows } = (await upgraded.database.current.execute(sql`
    SELECT v.state, r.state AS request,
      -- JavaScript knows no microseconds.
      v.ended_at = date_trunc('milliseconds', coalesce(v.expires_at, v.confirm_by)) AS on_time,
      v.expires_at - v.remind_at = interval '20 minutes' AS reminded
    FROM reservation.reservation v JOIN discovery.request r ON r.id = v.request_id
    ORDER BY v.id`)) as unknown as { rows: unknown[] }
  expect(rows).toEqual([
    { state: 'LAPSED', request: 'CLOSED', on_time: true, reminded: null },
    { state: 'EXPIRED', request: 'CLOSED', on_time: true, reminded: true },
    { state: 'CONFIRMED', request: 'HOLDING', on_time: null, reminded: true },
  ])
  await upgraded.stop()
})

const RECORDS = sql`
  SELECT count(*)::int AS count FROM audit.record WHERE entity_type = 'pharmacy'`

const rowsOf = async (database: Database, query: ReturnType<typeof sql>): Promise<unknown[]> =>
  ((await database.current.execute(query)) as unknown as { rows: unknown[] }).rows

it('FR-PHA-001 migration 0031 calls an old pharmacy by its number, and invents no papers', async () => {
  const store = await createStore()
  const old = await openOldVersion(store, 31)
  await old.transaction(async () => {
    await old.current.execute(
      sql`SELECT audit.act_as('system', NULL, NULL, 'system', gen_random_uuid())`,
    )
    await old.current.execute(sql`
      INSERT INTO pharmacy.pharmacy
        (number, address_ckb, address_ar, address_en, phone, licence_no, licence_authority,
         licence_expires_on)
      VALUES (12, 'x', 'x', 'x', '0', 'X-1', 'X', '2099-01-01')`)
    await old.current.execute(sql`UPDATE pharmacy.pharmacy SET state = 'VERIFIED'`)
  })
  const before = await rowsOf(old, RECORDS)
  expect(before).toEqual([{ count: 2 }])
  await old.close()

  const updated = await openDatabase(store)
  const rows = await rowsOf(
    updated,
    sql`
      SELECT state, trade_name_ckb, trade_name_ar, trade_name_en, legal_name, owner_name, latitude
      FROM pharmacy.pharmacy`,
  )
  expect(rows).toEqual([
    {
      state: 'VERIFIED',
      trade_name_ckb: 'دەرمانخانەی ژمارە 12',
      trade_name_ar: 'الصيدلية رقم 12',
      trade_name_en: 'Pharmacy 12',
      legal_name: null,
      owner_name: null,
      latitude: null,
    },
  ])
  // Nobody has decided anything.
  expect(await rowsOf(updated, RECORDS)).toEqual(before)
  await updated.close()
})

it('FR-NOT-015 migration 0032 keeps the alerts of before, and allows checks from now on', async () => {
  const store = await createStore()
  const old = await openOldVersion(store, 32)
  const device = id(1)
  await old.transaction(async () => {
    await old.current.execute(
      sql`SELECT audit.act_as('system', NULL, NULL, 'system', gen_random_uuid())`,
    )
    await old.current.execute(sql`
      WITH person AS (
        INSERT INTO identity.account (kind, name) VALUES ('staff', 'Somebody') RETURNING id
      ), phone AS (
        INSERT INTO notify.target (id, account_id, endpoint, p256dh, auth, server_key, device, created_at)
        SELECT ${device}, id, 'https://push.example/1', 'x', 'x', 'x', 'x', now() FROM person
        RETURNING id
      )
      INSERT INTO notify.delivery (target_id, kind, created_at, expires_at)
      SELECT id, 'TEST', now(), now() + interval '1 hour' FROM phone`)
  })
  await old.close()

  const updated = await openDatabase(store)
  const kinds = sql`SELECT kind, due_at FROM notify.delivery`
  expect(await rowsOf(updated, kinds)).toEqual([{ kind: 'TEST', due_at: null }])
  expect(
    await rowsOf(updated, sql`SELECT standard, least, most FROM admin.parameter WHERE id = 'P-61'`),
  ).toEqual([{ standard: 24, least: 12, most: 72 }])
  // A check without the time at which it was due could be sent again and again.
  await expect(
    updated.current.execute(sql`
      INSERT INTO notify.delivery (target_id, kind, pharmacy_id, created_at, expires_at)
      VALUES (${device}, 'CHECK', gen_random_uuid(), now(), now() + interval '1 hour')`),
  ).rejects.toMatchObject({
    cause: { message: expect.stringContaining('delivery_about') as string },
  })
  await updated.close()
})
