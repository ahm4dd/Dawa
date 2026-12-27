import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { EndOverdueRequestsHandler } from '@/modules/discovery/application/commands/end-overdue-requests.handler.js'
import { PharmacyReservations } from '@/modules/reservation/application/facades/pharmacy-reservations.js'
import { ReservationClock } from '@/modules/reservation/interface/jobs/reservation-clock.js'

import { Patient, refusal, sampleData } from './people.js'
import { bySystem, openStream, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

let server: TestServer
let medicine: Medicine
let one: Pharmacy
let two: Pharmacy
let patient: Patient
let requestId: string
let reservationId: string

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  medicine = sample.medicines[0] as Medicine
  ;[one, two] = sample.pharmacies
})
beforeEach(async () => {
  await resetDemo(server.url)
  patient = new Patient(server)
  requestId = await patient.ask(medicine)
  await one.answer('available')
  await two.answer('available')
  reservationId = await patient.reserve(requestId, one)
})
afterAll(async () => server.stop())

const run = async (statement: SQL): Promise<Record<string, unknown>[]> =>
  ((await server.database.current.execute(statement)) as { rows: Record<string, unknown>[] }).rows

/** Instead of waiting: all of this happened that much earlier. */
async function later(minutes: number): Promise<void> {
  const by = sql`make_interval(mins => ${minutes})`
  await run(sql`
    UPDATE discovery.request
    SET submitted_at = submitted_at - ${by}, expires_at = expires_at - ${by}
    WHERE id = ${requestId}`)
  await run(sql`
    UPDATE discovery.broadcast SET answer_until = answer_until - ${by}
    WHERE request_id = ${requestId}`)
  await run(sql`
    UPDATE reservation.reservation
    SET created_at = created_at - ${by}, confirm_by = confirm_by - ${by},
        confirmed_at = confirmed_at - ${by}, expires_at = expires_at - ${by},
        remind_at = remind_at - ${by}
    WHERE request_id = ${requestId}`)
}

/** One round of both clocks. The one for requests may come first, or last. */
async function clocks(): Promise<void> {
  await server.app.get(EndOverdueRequestsHandler).execute()
  await (server.app.get(ReservationClock) as unknown as { round(): Promise<void> }).round()
}

async function states(): Promise<string> {
  const [row] = await run(sql`
    SELECT r.state AS request, v.state AS reservation, v.ended_at = coalesce(v.expires_at, v.confirm_by) AS at
    FROM discovery.request r JOIN reservation.reservation v ON v.request_id = r.id
    WHERE v.id = ${reservationId}`)
  return [row?.['request'], row?.['reservation'], row?.['at'] === true ? 'on time' : '']
    .join(' ')
    .trim()
}

async function codeOf(): Promise<string> {
  const own = await patient.reservations()
  return own.find(({ id }) => id === reservationId)?.pickupCode ?? ''
}

/** What the pharmacy tries to do with it. */
const act = async (step: string, body: unknown = {}): Promise<Response> =>
  one.send(`${one.path}/reservations/${reservationId}/${step}`, body)

const late = { status: 409, code: 'wrong-state' }
/** The reason why PostgreSQL refused a statement. */
async function refused(statement: SQL): Promise<string> {
  try {
    await run(statement)
  } catch (error) {
    return String((error as { cause: unknown }).cause)
  }
  return 'accepted'
}

const minutesUntil = (time: string | null | undefined): number =>
  Math.round((Date.parse(time ?? '') - Date.now()) / 60_000)

describe('FR-RES-010 a pharmacy has 10 minutes to set it aside', () => {
  it('FR-RES-011 both sides see until when', async () => {
    const [own] = await patient.reservations()
    const [there] = await one.reservations()
    expect(minutesUntil(own?.endsAt)).toBe(10)
    expect(own?.remindAt).toBeNull()
    expect(there?.endsAt).toBe(own?.endsAt)
  })

  it('NFR-PERF-06 refuses late actions, although the clock has not come round', async () => {
    await later(10)
    expect(await states()).toBe('SATISFIED PENDING_CONFIRMATION')
    expect(await refusal(act('confirm'))).toEqual(late)
    expect(await refusal(act('decline', { reason: 'other' }))).toEqual(late)
    expect(await refusal(patient.send(`/v1/reservations/${reservationId}/cancel`))).toEqual(late)
  })

  it('lapses: both are told, and the patient can reserve elsewhere', async () => {
    await later(10)
    const streams = await Promise.all([
      openStream(`${server.url}/v1/demo/streams?as=patient:${patient.id}`),
      openStream(`${server.url}/v1/demo/streams?as=pharmacy:1`),
    ])
    await clocks()
    for (const stream of streams) {
      expect(await stream.next()).toBe('changed')
      stream.close()
    }
    expect(await states()).toBe('OPEN LAPSED on time')
    expect(await patient.ended()).toMatchObject([{ state: 'lapsed', setAsideAt: null }])
    expect(await one.ended()).toMatchObject([{ state: 'lapsed' }])
    // Whoever did not react in time may still have it.
    expect(await patient.requests()).toMatchObject([
      { offers: [{ pharmacy: { id: one.id } }, { pharmacy: { id: two.id } }] },
    ])
    await patient.reserve(requestId, two)
  })

  it('FR-REQ-045 after the hour of the request there are 20 more minutes', async () => {
    await run(sql`
      UPDATE discovery.request SET expires_at = submitted_at + interval '5 minutes' WHERE id = ${requestId}`)
    await later(12)
    await clocks()
    expect(await states()).toBe('OPEN LAPSED on time')
    const [own] = await patient.requests()
    // The time had passed two minutes before.
    expect(minutesUntil(own?.expiresAt)).toBe(18)
    await patient.reserve(requestId, two)
  })

  it('FR-REQ-045 nobody waits any more if that was long ago', async () => {
    await later(24 * 60)
    await clocks()
    expect(await states()).toBe('CLOSED LAPSED on time')
  })

  it('FR-REQ-045 also if the pharmacy is stopped before the clock has come round', async () => {
    await later(24 * 60)
    await bySystem(server, async () =>
      server.database.transaction(async () => server.app.get(PharmacyReservations).endAt(one.id)),
    )
    expect(await states()).toBe('CLOSED LAPSED on time')
  })
})

describe('FR-RES-015 a patient has 2 hours to collect it', () => {
  let code: string
  beforeEach(async () => {
    await one.setAside(reservationId)
    code = await codeOf()
  })

  it('FR-RES-011 FR-RES-014 both sides see until when, and the patient when to be reminded', async () => {
    const [own] = await patient.reservations()
    const [there] = await one.reservations()
    expect([minutesUntil(own?.endsAt), minutesUntil(own?.remindAt)]).toEqual([120, 100])
    expect(there?.endsAt).toBe(own?.endsAt)
    expect(there).not.toHaveProperty('remindAt')
  })

  it('can be collected in the last minute', async () => {
    await later(119)
    await clocks()
    await one.collect(reservationId, code)
    expect(await states()).toBe('CLOSED COLLECTED')
  })

  it('NFR-PERF-06 INV-15 after that the code opens nothing, although the clock has not come round', async () => {
    await later(120)
    const unknown = { status: 404, code: 'code-unknown' }
    expect(await refusal(one.send(`${one.path}/pickup-lookup`, { code }))).toEqual(unknown)
    expect(await refusal(act('collect', { code }))).toEqual(unknown)
    expect(await refusal(act('call-off', { reason: 'other' }))).toEqual(late)
    expect(await refusal(patient.send(`/v1/reservations/${reservationId}/cancel`))).toEqual(late)
    expect(await states()).toBe('SATISFIED CONFIRMED')
  })

  it('FR-REQ-042 it expires, and a request whose time is over is closed', async () => {
    await later(120)
    await clocks()
    expect(await states()).toBe('CLOSED EXPIRED on time')
    expect(await patient.ended()).toMatchObject([{ state: 'expired' }])
    expect(await one.ended()).toMatchObject([{ state: 'expired' }])
    // INV-14: written down as done by nobody.
    expect(
      await run(sql`
        SELECT actor_type FROM audit.record
        WHERE entity_id = ${reservationId} AND after ->> 'state' = 'EXPIRED'`),
    ).toEqual([{ actor_type: 'system' }])
  })

  it('FR-REQ-041 a request that still has time opens again', async () => {
    await run(sql`
      UPDATE discovery.request SET expires_at = expires_at + interval '3 hours' WHERE id = ${requestId}`)
    await later(120)
    await clocks()
    expect(await states()).toBe('OPEN EXPIRED on time')
    await patient.reserve(requestId, two)
  })
})

describe('the database refuses what is late or early', () => {
  it('INV-08 the end of a reservation that still has time', async () => {
    expect(
      await refused(sql`
        UPDATE reservation.reservation SET state = 'LAPSED', ended_at = confirm_by
        WHERE id = ${reservationId}`),
    ).toContain('still has time')
  })

  it('NFR-PERF-06 a late step, and an end at another time than its own', async () => {
    await later(11)
    expect(
      await refused(sql`
        UPDATE reservation.reservation SET state = 'CANCELLED_BY_PATIENT', ended_at = now()
        WHERE id = ${reservationId}`),
    ).toContain('the time of this reservation is over')
    expect(
      await refused(sql`
        UPDATE reservation.reservation SET state = 'LAPSED', ended_at = now()
        WHERE id = ${reservationId}`),
    ).toContain('ends at its own time')
  })
})

it('NFR-PERF-06 setting aside in the last moment and the end never both win', async () => {
  for (let round = 0; round < 8; round += 1) {
    await run(sql`
      UPDATE reservation.reservation
      SET confirm_by = date_trunc('milliseconds', now()) + make_interval(secs => ${round * 0.003})
      WHERE id = ${reservationId}`)
    const [asked] = await Promise.all([act('confirm'), clocks()])
    await clocks()
    expect(await states()).toMatch(asked.ok ? /SATISFIED CONFIRMED/u : /OPEN LAPSED on time/u)
    reservationId = asked.ok ? reservationId : await patient.reserve(requestId, one)
    if (asked.ok) {
      await patient.cancel(reservationId)
      reservationId = await patient.reserve(requestId, one)
    }
  }
})
