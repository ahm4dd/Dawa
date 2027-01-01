import { randomUUID } from 'node:crypto'

import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { ParameterService } from '@/modules/administration/index.js'
import { PeopleService } from '@/modules/identity/index.js'

import { Patient, sampleData } from './people.js'
import { bySystem, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine, PatientRequest } from '@dawa/contracts'

let server: TestServer
let medicines: Medicine[]
let one: Pharmacy
let two: Pharmacy
let patient: Patient

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  medicines = sample.medicines
  ;[one, two] = sample.pharmacies
})
beforeEach(async () => {
  await resetDemo(server.url)
  patient = new Patient(server)
  // The first visit makes the account.
  await patient.requests()
})
afterAll(async () => server.stop())

/** That many requests without medicines, one day apart. The newest was asked `days` days ago. */
const askedBefore = async (who: Patient, days: number, count: number): Promise<unknown> =>
  bySystem(server, async () =>
    server.database.current.execute(sql`
      INSERT INTO discovery.request
        (public_ref, patient_id, state, created_at, submitted_at, expires_at, param_version)
      SELECT 'R-' || translate(lpad((${days}::int * 200 + n)::text, 5, '0'), '0123456789', 'ABCDEFGHJK'),
        ${who.id}, 'EXPIRED', day, day, day + interval '1 hour', 1
      FROM generate_series(0, ${count - 1}) n,
        LATERAL (SELECT now() - make_interval(days => ${days}::int + n)) AS d(day)`),
  )

const agesOf = (requests: readonly PatientRequest[]): number[] =>
  requests.map(({ askedAt }) => Math.round((Date.now() - Date.parse(askedAt)) / 86_400_000))

const daysFrom = (first: number, count: number): number[] =>
  Array.from({ length: count }, (_, day) => first + day)

const lastOf = (requests: readonly PatientRequest[]): string => requests.at(-1)?.id ?? ''

describe('FR-ACC-020 a patient sees the requests of the last P-18a days', () => {
  it('shows the newest 20 at first, and everything else page after page', async () => {
    await askedBefore(patient, 1, 89)
    const live = await patient.requests()
    expect(agesOf(live)).toEqual(daysFrom(1, 20))
    // From the newest on: what is in the live list may have left it in between.
    const first = await patient.requests(live[0]?.id ?? '')
    expect(agesOf(first)).toEqual(daysFrom(2, 50))
    const second = await patient.requests(lastOf(first))
    expect(agesOf(second)).toEqual(daysFrom(52, 38))
    expect(await patient.requests(lastOf(second))).toEqual([])
  })

  it('P-18a does not show one that is a day too old, in neither list', async () => {
    await askedBefore(patient, 88, 4)
    const live = await patient.requests()
    expect(agesOf(live)).toEqual([88, 89])
    expect(agesOf(await patient.requests(live[0]?.id ?? ''))).toEqual([89])
  })

  it('P-18a still shows an old one that runs', async () => {
    const requestId = await patient.ask(medicines[0] as Medicine)
    await server.database.current.execute(
      sql`UPDATE discovery.request SET created_at = now() - interval '100 days' WHERE id = ${requestId}`,
    )
    expect(agesOf(await patient.requests())).toEqual([100])
  })

  it('P-18a counts at once, in both lists', async () => {
    await askedBefore(patient, 28, 5)
    const [newest] = await patient.requests()
    const service = server.app.get(ParameterService)
    const [administrator] = await server.app.get(PeopleService).administrators()
    const set = async (value: number) =>
      service.change(
        administrator?.name ?? '',
        { id: 'P-18a', value, reason: 'A test' },
        { store: true },
      )
    await set(30)
    try {
      expect(agesOf(await patient.requests())).toEqual([28, 29])
      expect(agesOf(await patient.requests(newest?.id ?? ''))).toEqual([29])
    } finally {
      await set(90)
    }
  })

  it('leaves out none of several requests of the same moment', async () => {
    await askedBefore(patient, 1, 60)
    await server.database.current.execute(
      sql`UPDATE discovery.request SET created_at = date_trunc('day', now()) - interval '5 days'
          WHERE patient_id = ${patient.id}`,
    )
    const live = await patient.requests()
    const first = await patient.requests(live[0]?.id ?? '')
    const second = await patient.requests(lastOf(first))
    const ids = [live[0], ...first, ...second].map((request) => request?.id)
    expect([first.length, second.length, new Set(ids).size]).toEqual([50, 9, 60])
  })

  it('shows each one with its reservations, also while it still runs', async () => {
    const requestId = await patient.ask(medicines.slice(0, 2))
    await one.answer('available')
    const collected = await patient.reserve(requestId, one, [0])
    const cancelled = await patient.reserve(requestId, one, [1])
    await patient.cancel(cancelled)
    // The newer one, where the history begins.
    const newer = await patient.ask(medicines[2] as Medicine)
    const held = await patient.reservations(newer)
    const ended = await patient.ended(newer)
    expect((await patient.requests(newer)).map(({ id }) => id)).toEqual([requestId])
    expect(held.map(({ id }) => id)).toEqual([collected])
    expect(ended.map(({ id }) => id)).toEqual([cancelled])
  })

  it('INV-03 says nothing about the request of somebody else, not even that it exists', async () => {
    await askedBefore(patient, 2, 3)
    const other = new Patient(server)
    await other.requests()
    await askedBefore(other, 1, 1)
    const [foreign] = await other.requests()
    expect(await patient.requests(foreign?.id ?? '')).toEqual([])
    expect(await patient.requests(randomUUID())).toEqual([])
    expect(await other.requests((await patient.requests())[0]?.id ?? '')).toEqual([])
  })

  it('refuses a place that is no ID, and what it does not know', async () => {
    for (const query of ['before=yesterday', `before=${randomUUID()}&patientId=${patient.id}`]) {
      for (const route of ['/v1/requests', '/v1/reservations', '/v1/reservations/ended']) {
        expect(JSON.parse(await patient.read(`${route}?${query}`))).toMatchObject({ status: 400 })
      }
    }
  })
})

/** Reserves at one, gives it back, and reserves at two. */
async function reserveAtBoth(): Promise<void> {
  const [medicine] = medicines as [Medicine]
  const requestId = await patient.ask(medicine)
  await one.answer('available')
  await two.answer('available')
  await patient.cancel(await patient.reserve(requestId, one))
  await patient.reserve(requestId, two)
}

/** How many pharmacies the patient sees when the reservation at pharmacy one is that old. */
async function seenAfter(days: number): Promise<number> {
  // Without the triggers, because no command can write such a day.
  await server.database.transaction(async () => {
    await server.database.current.execute(sql`SET LOCAL session_replication_role = replica`)
    await server.database.current.execute(sql`
      UPDATE reservation.reservation SET created_at = now() - make_interval(days => ${days}::int)
      WHERE patient_id = ${patient.id} AND pharmacy_id = ${one.id}`)
  })
  return (await patient.pharmacies()).length
}

describe('FR-ACC-020 a patient sees the pharmacies where they have reserved', () => {
  it('the latest one first, with hours and number, and each once', async () => {
    expect(await patient.pharmacies()).toEqual([])
    await reserveAtBoth()
    const found = await patient.pharmacies()
    expect(found.map(({ id }) => id)).toEqual([two.id, one.id])
    const [held] = await patient.reservations()
    const { openings, phone, ...who } = held?.pharmacy ?? {}
    expect(found[0]).toEqual({ ...who, current: { openings, phone } })
  })

  it('INV-11 and nobody else sees them, also not who only got an offer there', async () => {
    await reserveAtBoth()
    const other = new Patient(server)
    const [, medicine] = medicines as [Medicine, Medicine]
    await other.ask(medicine)
    await one.answer('available')
    expect(await other.requests()).toMatchObject([{ offers: [{ pharmacy: { id: one.id } }] }])
    expect(await other.pharmacies()).toEqual([])
  })

  it('P-18a not one from a day too long ago', async () => {
    await reserveAtBoth()
    expect([await seenAfter(89), await seenAfter(91)]).toEqual([2, 1])
  })
})
