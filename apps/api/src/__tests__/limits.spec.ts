import { problem } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { LiveService } from '@/app/live/live.service.js'
import { ReservationRepository } from '@/modules/reservation/application/ports/reservation.repository.js'

import { asking, askingTyped, Patient, refusal, sampleData } from './people.js'
import { bySystem, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

let server: TestServer
let medicines: Medicine[]
let one: Pharmacy
let two: Pharmacy
let patient: Patient

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  ;[one, two] = sample.pharmacies
  const { rows } = (await server.database.current.execute(sql`
    SELECT id FROM catalogue.product WHERE status = 'active' AND NOT controlled ORDER BY id LIMIT 20`)) as {
    rows: { id: string }[]
  }
  const [any] = sample.medicines
  medicines = rows.map(({ id }) => ({ ...(any as Medicine), id }))
})
beforeEach(async () => {
  vi.restoreAllMocks()
  await resetDemo(server.url)
  patient = new Patient(server)
})
afterAll(async () => server.stop())

const run = async (statement: SQL): Promise<Record<string, unknown>[]> =>
  ((await server.database.current.execute(statement)) as { rows: Record<string, unknown>[] }).rows

const some = (from: number, count = 1): Medicine[] => medicines.slice(from, from + count)
const tryToAsk = async (from: number, count = 1): Promise<Response> =>
  patient.send('/v1/requests', asking(some(from, count)))

/** The code of a refusal, and in how many minutes it is possible again. */
async function refused(response: Response): Promise<string> {
  const { code, until } = problem.parse(await response.json())
  const minutes = until && Math.round((Date.parse(until) - Date.now()) / 60_000)
  return [response.status, code, minutes].filter((part) => part !== undefined).join(' ')
}

/** All requests of this patient were sent that much earlier. */
const earlier = async (interval: string): Promise<unknown> =>
  run(sql`
    UPDATE discovery.request SET submitted_at = submitted_at - ${interval}::interval,
      expires_at = expires_at - ${interval}::interval
    WHERE patient_id = ${patient.id}`)

/** Asks and closes again, so that only the number of requests counts. */
async function askAndClose(from: number, count = 1): Promise<void> {
  await patient.close(await patient.ask(some(from, count)))
}

describe('FR-ABU-001 P-06 requests in 24 hours', () => {
  it('the fifth is allowed, the sixth only when the first is a day old', async () => {
    await askAndClose(0)
    await earlier('23 hours')
    for (const index of [1, 2, 3, 4]) await askAndClose(index)
    const response = await tryToAsk(5)
    expect(Math.round(Number(response.headers.get('retry-after')) / 60)).toBe(60)
    expect(await refused(response)).toBe('429 too-many-requests 60')
    await earlier('1 hour')
    expect((await tryToAsk(5)).status).toBe(201)
  })

  it('another patient has limits of their own', async () => {
    for (const index of [0, 1, 2, 3, 4]) await askAndClose(index)
    expect((await tryToAsk(5)).ok).toBe(false)
    expect(await new Patient(server).ask(some(5))).toBeTruthy()
  })
})

describe('FR-ABU-002 INV-29 P-07 open requests', () => {
  it('two at the same time, and a third one when one of them is closed', async () => {
    const first = await patient.ask(some(0))
    await patient.ask(some(1))
    expect(await refused(await tryToAsk(2))).toBe('409 too-many-open')
    await patient.close(first)
    expect((await tryToAsk(2)).status).toBe(201)
  })

  it('one whose time is over does not count, before the clock has come round', async () => {
    await patient.ask(some(0))
    await patient.ask(some(1))
    // The clock runs in this server too. What it had ended before would prove nothing.
    const late = await run(sql`
      UPDATE discovery.request SET submitted_at = now() - interval '2 hours', expires_at = now()
      WHERE patient_id = ${patient.id} RETURNING state`)
    expect(late).toEqual([{ state: 'OPEN' }, { state: 'OPEN' }])
    expect((await tryToAsk(2)).status).toBe(201)
  })

  it('FR-REQ-045 one that was opened again does not count', async () => {
    const first = await patient.ask(some(0))
    await one.answer('available')
    await patient.ask(some(1))
    const reservationId = await patient.reserve(first, one)
    expect(await refused(await tryToAsk(2))).toBe('409 too-many-open')
    // Less time than a patient gets after a failed hold, so it is opened again.
    await run(sql`
      UPDATE discovery.request SET expires_at = now() + interval '5 minutes' WHERE id = ${first}`)
    await one.decline(reservationId, 'other')
    expect((await tryToAsk(2)).status).toBe(201)
    expect((await patient.requests()).filter(({ ended }) => !ended)).toHaveLength(3)
    expect(await refused(await tryToAsk(3))).toBe('409 too-many-open')
  })

  it('five at the same moment: exactly two pass', async () => {
    const answers = await Promise.all([0, 1, 2, 3, 4].map(async (index) => tryToAsk(index)))
    const refusals = answers.filter(({ ok }) => !ok)
    expect(refusals).toHaveLength(3)
    for (const each of refusals) expect((await refusal(each)).code).toBe('too-many-open')
  })

  it('the database refuses it too, without the application', async () => {
    await patient.ask(some(0))
    await patient.ask(some(1))
    const opening = bySystem(server, async () => {
      const [draft] = await run(sql`
        INSERT INTO discovery.request (patient_id, public_ref, param_version)
        VALUES (${patient.id}, 'R-ABCDE', 1) RETURNING id`)
      await run(sql`
        UPDATE discovery.request
        SET state = 'OPEN', submitted_at = now(), expires_at = now() + interval '1 hour'
        WHERE id = ${draft?.['id']}`)
    })
    await expect(opening).rejects.toMatchObject({
      cause: { message: 'INV-29 requests: this patient has enough open requests' },
    })
  })
})

describe('FR-ABU-003 P-08 the same medicines again', () => {
  it('only after half an hour, also when the first request is closed', async () => {
    const requestId = await patient.ask(some(0, 2))
    await patient.close(requestId)
    await earlier('10 minutes')
    const again = asking(some(0, 2).toReversed(), 7)
    // It says which one that was, so the app can offer it.
    const answer = await patient.send('/v1/requests', again)
    expect(await answer.json()).toMatchObject({ requestId })
    expect(await refused(await patient.send('/v1/requests', again))).toBe('409 asked-already 20')
    expect((await tryToAsk(0)).status).toBe(201)
    await earlier('20 minutes')
    expect((await patient.send('/v1/requests', again)).status).toBe(201)
  })

  it('an ID in capital letters is no other medicine', async () => {
    const [first] = some(0)
    if (!first) throw new Error('No samples')
    const loud = { ...first, id: first.id.toUpperCase() }
    expect(loud.id).not.toBe(first.id)
    const twice = await patient.send('/v1/requests', asking([first, loud]))
    expect(await refusal(twice)).toEqual({ status: 400, code: 'medicine-twice' })
    await patient.close(await patient.ask(first))
    const again = await patient.send('/v1/requests', asking(loud))
    expect(await refused(again)).toBe('409 asked-already 30')
  })

  it('a typed name is the same, however its letters are written', async () => {
    await patient.close(await patient.askTyped({ name: 'Zorvaqil', strength: '20 mg' }))
    const again = askingTyped({ name: 'ZORVAQIL', strength: '20mg' })
    expect(await refused(await patient.send('/v1/requests', again))).toBe('409 asked-already 30')
  })
})

describe('FR-ABU-004 P-53 different medicines in 7 days', () => {
  it('fifteen, also over several days', async () => {
    await askAndClose(0, 5)
    await earlier('5 days')
    await askAndClose(5, 5)
    await earlier('1 day')
    await askAndClose(10, 4)
    expect(await refused(await tryToAsk(14, 2))).toBe(`429 too-many-requests ${24 * 60}`)
    // One new medicine, and one from before.
    expect((await patient.send('/v1/requests', asking([...some(14), ...some(0)]))).status).toBe(201)
  })
})

const reserving = async (requests: readonly string[]): Promise<Response[]> =>
  Promise.all(
    requests.flatMap((id) => [0, 1].map(async (place) => patient.tryToReserve(id, one, [place]))),
  )

it('FR-RES-001 a pharmacy hears of a reservation, however its ID was written', async () => {
  const requestId = await patient.ask(some(0))
  await one.answer('available')
  const body = await patient.reserveBody(requestId, one)
  const publish = vi.spyOn(server.app.get(LiveService), 'publish')
  const loud = { ...body, pharmacyId: body.pharmacyId.toUpperCase() }
  expect((await patient.send('/v1/reservations', loud)).status).toBe(201)
  expect(publish).toHaveBeenCalledExactlyOnceWith([`patient:${patient.id}`, `pharmacy:${one.id}`])
})

describe('FR-RES-012 INV-29 P-09 reservations at the same time', () => {
  it('three of four at the same moment, and another one after a cancellation', async () => {
    const first = await patient.ask(some(0, 2))
    await one.answer('available')
    const requests = [first, await patient.ask(some(2, 2))]
    await one.answer('available')
    const answers = await reserving(requests)
    const refusals = answers.filter(({ ok }) => !ok)
    expect(refusals).toHaveLength(1)
    expect(await refused(refusals[0] as Response)).toBe('409 too-many-reserved')
    const [active] = await patient.reservations()
    await patient.cancel(active?.id ?? '')
    const again = await reserving(requests)
    expect(again.filter(({ ok }) => ok)).toHaveLength(1)
  })

  it('the database refuses it too, with the same code', async () => {
    const first = await patient.ask(some(0, 3))
    await one.answer('available')
    const second = await patient.ask(some(3))
    await one.answer('available')
    for (const place of [0, 1, 2]) await patient.reserve(first, one, [place])
    const count = vi
      .spyOn(server.app.get(ReservationRepository), 'countActive')
      .mockResolvedValue(0)
    expect(await refused(await patient.tryToReserve(second, one))).toBe('409 too-many-reserved')
    count.mockRestore()
    expect(await patient.reservations()).toHaveLength(3)
  })
})

/** Set aside that many days ago, and never collected. */
async function notCollected(days: number, index: number): Promise<void> {
  const requestId = await patient.ask(some(index))
  await two.answer('available')
  const id = await patient.reserve(requestId, two)
  await two.setAside(id)
  await run(sql`
    UPDATE reservation.reservation
    SET created_at = created_at - make_interval(days => ${days}, hours => 2),
        confirm_by = confirm_by - make_interval(days => ${days}, hours => 2),
        confirmed_at = confirmed_at - make_interval(days => ${days}, hours => 2),
        expires_at = expires_at - make_interval(days => ${days}, hours => 2),
        remind_at = remind_at - make_interval(days => ${days}, hours => 2)
    WHERE id = ${id}`)
  await earlier('2 days')
}

/** Which of these reservations count, as the length of their pause. Nothing of it is stored. */
async function pausesOf(
  each: readonly { state: string; hours: number; version: number }[],
): Promise<unknown> {
  const { database } = server
  const trial = database.transaction(async () => {
    // Only a trial, without the triggers: the function has to choose by itself.
    await run(sql`SET LOCAL session_replication_role = replica`)
    await run(sql`
      INSERT INTO admin.parameter_set (version, "values", changes, reason)
      SELECT 901, "values" || '{"P-10b": 14}', changes, 'Migration 0000' FROM admin.parameter_set
      ORDER BY version DESC LIMIT 1`)
    await run(sql`
      INSERT INTO admin.parameter_set (version, "values", changes, reason)
      SELECT 902, "values" - 'P-10b', changes, 'Migration 0000' FROM admin.parameter_set
      ORDER BY version DESC LIMIT 1`)
    for (const { state, hours, version } of each) {
      await run(sql`
        INSERT INTO reservation.reservation
          (request_id, patient_id, pharmacy_id, state, pickup_code, confirm_by, confirmed_at,
           expires_at, remind_at, collected_at, ended_at, ended_by, cancel_reason, refusal_reason,
           param_version)
        VALUES (gen_random_uuid(), ${patient.id}, gen_random_uuid(), ${state}, 'ABCDEF',
          now() - interval '3 days', now() - interval '3 days',
          now() + make_interval(hours => ${hours}),
          now() + make_interval(hours => ${hours}, mins => -20),
          CASE WHEN ${state} = 'COLLECTED' THEN now() END,
          CASE WHEN ${state} NOT IN ('CONFIRMED', 'COLLECTED') THEN now() END,
          CASE WHEN ${state} = 'NOT_DISPENSED' THEN gen_random_uuid() END,
          CASE WHEN ${state} = 'CANCELLED_BY_PHARMACY' THEN 'PHARMACY_INACTIVE' END,
          CASE WHEN ${state} = 'NOT_DISPENSED' THEN 'OTHER' END, ${version})`)
    }
    const found = await run(sql`
      SELECT pause_days FROM reservation.not_collected(${patient.id}::uuid) ORDER BY pause_days`)
    throw Object.assign(new Error('Only a trial'), { found })
  })
  return trial.catch((error: unknown) => {
    if (!(error instanceof Error && 'found' in error)) throw error
    return (error.found as { pause_days: number }[]).map((row) => row.pause_days)
  })
}

describe('FR-ABU-020 FR-RES-016 medicines that nobody collects', () => {
  it('INV-06 the pause is as long as it was when the patient reserved, or the standard', async () => {
    const pauses = await pausesOf([
      { state: 'EXPIRED', hours: -1, version: 901 },
      { state: 'EXPIRED', hours: -1, version: 902 },
    ])
    expect(pauses).toEqual([7, 14])
  })

  // One that was never set aside has no end that could be missed (`reservation_reminder_check`).
  it('only what was set aside and not collected counts', async () => {
    const others = ['COLLECTED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_PHARMACY', 'NOT_DISPENSED']
    const pauses = await pausesOf([
      ...others.map((state) => ({ state, hours: -1, version: 901 })),
      { state: 'CONFIRMED', hours: 1, version: 901 },
      { state: 'EXPIRED', hours: -24 * 61, version: 901 },
      // The time is over, and the clock has not come round.
      { state: 'CONFIRMED', hours: -1, version: 902 },
    ])
    expect(pauses).toEqual([7])
  })

  it('the third time in 30 days is a pause of 7 days, and it ends', async () => {
    await notCollected(20, 0)
    await notCollected(10, 1)
    expect((await tryToAsk(5)).status).toBe(201)
    await notCollected(3, 2)
    expect(await refused(await tryToAsk(6))).toBe(`403 asking-paused ${4 * 24 * 60}`)
    await run(sql`
      UPDATE reservation.reservation
      SET confirmed_at = confirmed_at - interval '4 days', expires_at = expires_at - interval '4 days',
          remind_at = remind_at - interval '4 days', created_at = created_at - interval '4 days',
          confirm_by = confirm_by - interval '4 days'
      WHERE patient_id = ${patient.id}`)
    expect((await tryToAsk(6)).status).toBe(201)
  })
})
