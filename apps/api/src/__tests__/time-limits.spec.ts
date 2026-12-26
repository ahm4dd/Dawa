import { request } from '@dawa/database/discovery'
import { eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { RequestService } from '@/modules/discovery/index.js'

import { memberOf, Patient, refusal, sampleData } from './people.js'
import { openStream, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

let server: TestServer
let medicine: Medicine
let one: Pharmacy
let two: Pharmacy
let patient: Patient

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  medicine = sample.medicines[0] as Medicine
  ;[one, two] = sample.pharmacies
})
beforeEach(async () => {
  await resetDemo(server.url)
  patient = new Patient(server)
})
afterAll(async () => server.stop())

/** Instead of waiting: everything about this request happened that much earlier. */
async function later(requestId: string, minutes: number): Promise<void> {
  const by = sql`make_interval(mins => ${minutes})`
  await server.database.current.execute(sql`
    UPDATE discovery.request
    SET submitted_at = submitted_at - ${by}, expires_at = expires_at - ${by}
    WHERE id = ${requestId}`)
  await server.database.current.execute(sql`
    UPDATE discovery.broadcast SET answer_until = answer_until - ${by}
    WHERE request_id = ${requestId}`)
}

async function stateOf(requestId: string): Promise<string | undefined> {
  const [row] = await server.database.current
    .select({ state: request.state })
    .from(request)
    .where(eq(request.id, requestId))
  return row?.state
}

/** The reason why PostgreSQL refused a statement. */
async function refused(statement: SQL): Promise<string> {
  try {
    await server.database.current.execute(statement)
  } catch (error) {
    return String((error as { cause: unknown }).cause)
  }
  return 'accepted'
}

const clock = async (): Promise<void> => server.app.get(RequestService).endOverdue()

const reserveLate = async (requestId: string, pharmacy: Pharmacy) =>
  refusal(patient.send('/v1/reservations', { requestId, pharmacyId: pharmacy.id }))

const minutesLeft = async (): Promise<number> => {
  const [own] = await patient.requests()
  return Math.round((Date.parse(own?.expiresAt ?? '') - Date.now()) / 60_000)
}

describe('a request ends after 60 minutes', () => {
  it('FR-REQ-012 patient and pharmacy see when', async () => {
    await patient.ask(medicine)
    expect(await minutesLeft()).toBe(60)
    const [own] = await patient.requests()
    const [asked] = await one.board()
    expect(own).toMatchObject({ answersUntil: own?.expiresAt, ended: false })
    expect(asked).toMatchObject({ answerUntil: own?.expiresAt, closed: false })
  })

  it('NFR-PERF-06 refuses late actions, although the clock has not come round', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await later(requestId, 60)
    expect(await stateOf(requestId)).toBe('OPEN')

    expect(await patient.requests()).toMatchObject([{ ended: true, closed: false }])
    expect(await one.board()).toMatchObject([{ answer: 'available', closed: true }])
    expect(await two.board()).toMatchObject([{ answer: null, closed: true }])

    const late = { status: 409, code: 'wrong-state' }
    expect(await reserveLate(requestId, one)).toEqual(late)
    const [asked] = await two.board()
    const answers = `${two.path}/broadcasts/${asked?.id}/responses`
    expect(await refusal(two.send(answers, { answer: 'available' }))).toEqual(late)
    const change = await one.changePath()
    expect(await refusal(one.send(change, { answer: 'unavailable' }))).toEqual(late)
    expect(await refusal(patient.send(`/v1/requests/${requestId}/close`))).toEqual(late)
  })

  it('FR-REQ-042 the clock writes it down and tells everyone', async () => {
    const requestId = await patient.ask(medicine)
    const inTime = await new Patient(server).ask(medicine)
    await later(requestId, 60)
    const streams = await Promise.all([
      openStream(`${server.url}/v1/demo/streams?as=patient:${patient.id}`),
      openStream(`${server.url}/v1/demo/streams?as=pharmacy:2`),
    ])
    await clock()
    for (const stream of streams) {
      // The first event says that the stream is open.
      expect(await stream.next()).toBe('changed')
      stream.close()
    }
    expect(await stateOf(requestId)).toBe('EXPIRED')
    expect(await stateOf(inTime)).toBe('OPEN')
  })

  it('FR-REQ-042 a request that was reserved before is CLOSED and not EXPIRED', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await patient.cancel(await patient.reserve(requestId, one))
    await later(requestId, 60)
    await clock()
    expect(await stateOf(requestId)).toBe('CLOSED')
    expect(await patient.requests()).toMatchObject([{ ended: true, closed: false }])
  })
})

describe('a reservation outlives its request', () => {
  let requestId: string
  let reservationId: string

  beforeEach(async () => {
    requestId = await patient.ask(medicine)
    await one.answer('available')
    await two.answer('available')
    reservationId = await patient.reserve(requestId, one)
    await later(requestId, 60)
  })

  it('FR-REQ-042 it can still be set aside and collected', async () => {
    await clock()
    expect(await stateOf(requestId)).toBe('HOLDING')
    await one.setAside(reservationId)
    const [{ pickupCode } = {}] = await patient.reservations()
    await one.collect(reservationId, pickupCode ?? '')
    expect(await stateOf(requestId)).toBe('CLOSED')
  })

  it('FR-REQ-043 a pharmacy cannot tell that the medicine is reserved elsewhere', async () => {
    const [seen] = await two.board()
    expect(seen).toMatchObject({ closed: true })
    await one.decline(reservationId, 'other')
    expect(await two.board()).toEqual([seen])
  })

  it('FR-REQ-045 after a failed hold there are 20 minutes to choose another pharmacy', async () => {
    await one.decline(reservationId, 'out-of-stock')
    expect(await minutesLeft()).toBe(20)
    expect(await patient.requests()).toMatchObject([
      { ended: false, offers: [{ pharmacy: { id: two.id } }] },
    ])
    // The time to answer does not start again.
    const change = await two.changePath()
    expect(await refusal(two.send(change, { answer: 'unavailable' }))).toMatchObject({
      code: 'wrong-state',
    })
    await patient.reserve(requestId, two)
    expect(await stateOf(requestId)).toBe('SATISFIED')
  })

  it('FR-REQ-041 it does not open again when the patient cancels', async () => {
    await patient.cancel(reservationId)
    expect(await stateOf(requestId)).toBe('CLOSED')
    expect(await reserveLate(requestId, two)).toMatchObject({ code: 'wrong-state' })
  })
})

describe('FR-REQ-045 more time after a failed hold', () => {
  it('is never less than what was left', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await one.decline(await patient.reserve(requestId, one), 'other')
    expect(await minutesLeft()).toBe(60)
  })

  it('P-66 comes three times at most', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    const again = sql`UPDATE discovery.request SET reopened = 3 WHERE id = ${requestId}`
    const reservationId = await patient.reserve(requestId, one)
    await server.database.current.execute(again)
    await later(requestId, 60)
    await one.decline(reservationId, 'other')
    expect(await stateOf(requestId)).toBe('CLOSED')
    expect(await patient.requests()).toMatchObject([{ ended: true }])
  })
})

it('NFR-PERF-06 reserving in the last moment and the end never both win', async () => {
  for (let round = 0; round < 12; round += 1) {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await server.database.current.execute(sql`
      UPDATE discovery.request SET expires_at = now() + make_interval(secs => ${round * 0.002})
      WHERE id = ${requestId}`)
    const body = { requestId, pharmacyId: one.id }
    const [reserved] = await Promise.all([patient.send('/v1/reservations', body), clock()])
    await clock()
    const [found] = await patient.reservations()
    const isReserved = found?.requestId === requestId
    const state = await stateOf(requestId)
    expect(isReserved).toBe(reserved.ok)
    expect(isReserved ? ['SATISFIED', 'HOLDING'] : ['EXPIRED']).toContain(state)
  }
})

describe('the database refuses what is late', () => {
  it('NFR-PERF-06 an answer and a reservation', async () => {
    const requestId = await patient.ask(medicine)
    await later(requestId, 60)
    expect(
      await refused(sql`
        INSERT INTO discovery.response (request_id, request_line_id, pharmacy_id, status, quantity, answered_by)
        SELECT request_id, id, ${one.id}, 'AVAILABLE', 1, ${memberOf(one)}
        FROM discovery.request_line WHERE request_id = ${requestId}`),
    ).toContain('the time to answer is over')
    expect(
      await refused(sql`UPDATE discovery.request SET state = 'SATISFIED' WHERE id = ${requestId}`),
    ).toContain('the time of this request is over')
  })

  it('INV-08 the end of a request that still has time', async () => {
    const requestId = await patient.ask(medicine)
    expect(
      await refused(sql`UPDATE discovery.request SET state = 'EXPIRED' WHERE id = ${requestId}`),
    ).toContain('still has time')
  })
})
