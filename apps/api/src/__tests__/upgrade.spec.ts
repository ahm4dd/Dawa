import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { openDatabase } from '@dawa/database'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { HoursService } from '@/modules/pharmacy/index.js'

import { Patient, refusal, sampleData } from './people.js'
import { createStore, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

const MIGRATIONS = fileURLToPath(
  new URL('../../../../packages/database/migrations', import.meta.url),
)
const PATIENT = 'aaaaaaaa-0000-4000-8000-000000000001'
const id = (last: number): string => `bbbbbbbb-0000-4000-8000-${String(last).padStart(12, '0')}`

let server: TestServer
let medicines: Medicine[]
let one: Pharmacy
let patient: Patient

/** Fills a database as the version before migration 0002 left it, then starts the new version on it. */
beforeAll(async () => {
  const store = await createStore()
  const migrationsFolder = await mkdtemp(join(tmpdir(), 'dawa-migrations-'))
  await cp(MIGRATIONS, migrationsFolder, { recursive: true })
  const journalFile = join(migrationsFolder, 'meta/_journal.json')
  const journal = JSON.parse(await readFile(journalFile, 'utf8')) as { entries: unknown[] }
  await writeFile(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, 2) }))

  const old = await openDatabase({ ...store, migrationsFolder })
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
  // Not one of the samples, so nothing gives it other hours.
  await run(sql`INSERT INTO pharmacy.pharmacy (id, number) VALUES (${id(19)}, 9)`)
  await old.close()
  await rm(migrationsFolder, { recursive: true, force: true })

  server = await startServer(store)
  const sample = await sampleData(server)
  ;({ medicines } = sample)
  ;[one] = sample.pharmacies
  patient = new Patient(server, PATIENT)
})
afterAll(async () => server.stop())

describe('migrations 0002 and 0003 on a database that is already in use', () => {
  it('keeps every request, answer and reservation', async () => {
    expect(await patient.requests()).toMatchObject(
      [20, 21, 22].map((request) => ({
        id: id(request),
        medicine: { id: id(1), name: 'Insulin glargine' },
        packs: 2,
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
    const response = await patient.send('/v1/requests', { medicineId: id(1), packs: 1 })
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

  it('0008 keeps the hours that a real pharmacy had, for every weekday', async () => {
    const { schedule } = await server.app.get(HoursService).show(9)
    const hours = [{ opensAt: '08:00', closesAt: '22:00' }]
    expect(schedule).toEqual({ week: Array.from({ length: 7 }, () => hours), days: [] })
  })

  it('lets old requests and reservations use the new changes', async () => {
    await patient.cancel(id(51))
    expect(await patient.ended()).toMatchObject([{ id: id(51), state: 'cancelled' }])
    await patient.close(id(21))
    await patient.reserve(id(20), one)
    await one.pause(15)
    expect(await patient.requests()).toMatchObject([{}, { closed: true }, { closed: false }])
  })
})
