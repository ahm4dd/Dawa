import { auditRecord } from '@dawa/database/audit'
import { pharmacy } from '@dawa/database/pharmacy'
import { desc, eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { LiveNews } from '@/shared-kernel/live-news.js'

import { Patient, refusal, sampleData } from './people.js'
import { bySystem, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { ChangedHours, Medicine } from '@dawa/contracts'

const WHOLE_DAY = [{ opensAt: '00:00', closesAt: '00:00' }]
const SHIFTS = [
  { opensAt: '09:00', closesAt: '13:00' },
  { opensAt: '16:00', closesAt: '01:00' },
]
const NIGHT = [{ opensAt: '22:00', closesAt: '08:00' }]
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7]

let server: TestServer
let medicine: Medicine
let one: Pharmacy

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  ;[medicine] = sample.medicines as [Medicine]
  ;[one] = sample.pharmacies
})
beforeEach(async () => {
  vi.restoreAllMocks()
  await resetDemo(server.url)
})
afterAll(async () => server.stop())

const change = async (wanted: unknown): Promise<Response> => one.send(`${one.path}/hours`, wanted)
const store = async (wanted: ChangedHours): Promise<void> => {
  expect((await change(wanted)).status).toBe(200)
}
const dayIn = async (days: number): Promise<string> => {
  const { rows } = (await server.database.current.execute(
    sql`SELECT (pharmacy.today() + ${days}::int)::text AS day`,
  )) as unknown as { rows: { day: string }[] }
  return rows[0]?.day ?? ''
}

describe('FR-PHA-015 the owner sets the usual hours', () => {
  it('of some weekdays, also after midnight, and leaves the others alone', async () => {
    expect(await one.hours()).toEqual({
      week: EVERY_DAY.map(() => WHOLE_DAY),
      days: [],
      periodsPerDay: 3,
    })
    await store({ weekdays: [6, 7], hours: SHIFTS })
    await store({ weekdays: [5], hours: [] })
    const { week } = await one.hours()
    expect(week).toEqual([WHOLE_DAY, WHOLE_DAY, WHOLE_DAY, WHOLE_DAY, [], SHIFTS, SHIFTS])
  })

  it('INV-14 the record says who it was', async () => {
    await store({ weekdays: [5], hours: [] })
    const records = await server.database.current
      .select()
      .from(auditRecord)
      .orderBy(desc(auditRecord.seq))
      .limit(2)
    const [row] = await server.database.current
      .select({ by: pharmacy.hoursChangedBy })
      .from(pharmacy)
      .where(eq(pharmacy.id, one.id))
    expect(row?.by).toEqual(expect.any(String))
    expect(records).toMatchObject([
      { entityId: one.id, actorType: 'staff', actorId: row?.by },
      { actorType: 'staff', actorId: row?.by, before: { weekday: 5 } },
    ])
  })

  it('P-35 takes three periods for a day, and not four', async () => {
    const four = ['01', '03', '05', '07'].map((hour) => ({
      opensAt: `${hour}:00`,
      closesAt: `${hour}:30`,
    }))
    await store({ weekdays: [1], hours: four.slice(1) })
    expect(await refusal(change({ weekdays: [1], hours: four }))).toEqual({
      status: 400,
      code: 'wrong-hours',
    })
    expect((await one.hours()).week[0]).toEqual(four.slice(1))
  })
})

describe('FR-PHA-016 the owner marks one date', () => {
  it('FR-PHA-017 as closed, with a night duty on top, and takes both back', async () => {
    const day = await dayIn(3)
    await store({ day, hours: [] })
    await store({ day, duty: NIGHT })
    expect((await one.hours()).days).toEqual([{ day, hours: [], duty: NIGHT }])
    await store({ day, hours: SHIFTS })
    expect((await one.hours()).days).toEqual([{ day, hours: SHIFTS, duty: NIGHT }])
    await store({ day, hours: null, duty: [] })
    expect((await one.hours()).days).toEqual([])
  })

  it('INV-01 INV-28 closed today counts at once', async () => {
    const day = await dayIn(0)
    const patient = new Patient(server)
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    // The evening before could still run.
    await store({ weekdays: EVERY_DAY, hours: [] })
    await store({ day, duty: WHOLE_DAY })
    expect((await patient.reserveBody(requestId, one)).pharmacyId).toBe(one.id)
    await store({ day, duty: [] })
    const body = await patient.reserveBody(requestId, one)
    expect(await refusal(patient.send('/v1/reservations', body))).toEqual({
      status: 409,
      code: 'pharmacy-closed',
    })
    await store({ day, duty: WHOLE_DAY })
    expect((await patient.send('/v1/reservations', body)).status).toBe(201)
  })

  it('a date without any change stays as it is', async () => {
    const day = await dayIn(3)
    await store({ day, hours: [], duty: NIGHT })
    await store({ day })
    expect((await one.hours()).days).toEqual([{ day, hours: [], duty: NIGHT }])
  })

  it('two devices at the same moment leave one of both, and no mixture', async () => {
    const day = await dayIn(3)
    await Promise.all([
      store({ day, hours: SHIFTS, duty: [] }),
      store({ day, hours: [], duty: NIGHT }),
    ])
    expect([[{ day, hours: SHIFTS, duty: [] }], [{ day, hours: [], duty: NIGHT }]]).toContainEqual(
      (await one.hours()).days,
    )
  })

  it.each([
    [-1, 200],
    [-2, 400],
    [366, 200],
    [367, 400],
  ])('%i days from today is answered with %i', async (days, status) => {
    expect((await change({ day: await dayIn(days), hours: [] })).status).toBe(status)
  })
})

describe('what is not taken', () => {
  it.each([
    ['periods that overlap', { weekdays: [1], hours: [...SHIFTS, ...NIGHT] }, 'wrong-hours'],
    ['no weekday', { weekdays: [], hours: [] }, 'request-invalid'],
    ['an eighth weekday', { weekdays: [8], hours: [] }, 'request-invalid'],
    [
      'a time that does not exist',
      { weekdays: [1], hours: [{ opensAt: '08:00', closesAt: '24:00' }] },
      'request-invalid',
    ],
    ['a year that the database does not know', { day: '0000-01-01', hours: [] }, 'request-invalid'],
    ['a date that does not exist', { day: '2027-02-30', hours: [] }, 'request-invalid'],
    ['a date and weekdays', { day: '2027-02-03', weekdays: [1], hours: [] }, 'request-invalid'],
    ['a duty every week', { weekdays: [1], hours: [], duty: NIGHT }, 'request-invalid'],
  ])('%s', async (_, wanted, code) => {
    const before = await one.hours()
    expect(await refusal(change(wanted))).toEqual({ status: 400, code })
    expect(await one.hours()).toEqual(before)
  })
})

it('SRS §7.3.3 a reservation goes on, and only a real change is news', async () => {
  const patient = new Patient(server)
  const requestId = await patient.ask(medicine)
  await one.answer('available')
  await patient.reserve(requestId, one)
  const publish = vi.spyOn(server.app.get(LiveNews, { strict: false }), 'publish')
  await store({ weekdays: EVERY_DAY, hours: [] })
  expect(publish.mock.calls.flatMap(([topics]) => topics).toSorted()).toEqual([
    `patient:${patient.id}`,
    `pharmacy:${one.id}`,
  ])
  expect(await patient.reservations()).toMatchObject([
    { state: 'pending', pharmacy: { openings: [] } },
  ])
  publish.mockClear()
  await store({ weekdays: EVERY_DAY, hours: [] })
  expect(publish).not.toHaveBeenCalled()
})

// The last one, because nothing brings it back.
it('SRS §7.3.6 a pharmacy that has left sets no hours', async () => {
  await bySystem(server, async () =>
    server.database.current
      .update(pharmacy)
      .set({ state: 'DEACTIVATED' })
      .where(eq(pharmacy.id, one.id)),
  )
  expect(await refusal(change({ weekdays: [1], hours: [] }))).toMatchObject({ status: 409 })
})
