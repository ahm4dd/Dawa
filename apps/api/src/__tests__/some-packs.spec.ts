import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { memberOf, Patient, refusal, sampleData } from './people.js'
import { bySystem, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { LineAnswer, Medicine } from '@dawa/contracts'

const DOES_NOT_FIT = { status: 400, code: 'request-invalid' }
const NOT_OFFERED = { status: 409, code: 'not-offered' }
const CHANGED = { status: 409, code: 'offer-changed' }

let server: TestServer
let medicine: Medicine
let other: Medicine
let one: Pharmacy
let two: Pharmacy
let patient: Patient

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  ;[medicine, other] = medicines as [Medicine, Medicine]
  ;[one, two] = pharmacies
})
beforeEach(async () => {
  await resetDemo(server.url)
  patient = new Patient(server)
})
afterAll(async () => server.stop())

const answerWith = async (pharmacy: Pharmacy, ...answers: LineAnswer[]): Promise<Response> =>
  pharmacy.send(await pharmacy.answerPath(), { answers })

const changeTo = async (pharmacy: Pharmacy, answer: LineAnswer): Promise<Response> =>
  pharmacy.send(await pharmacy.changePath(), answer)

/** The words of the database when it refuses, or undefined. */
async function refused(work: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await bySystem(server, work)
    return undefined
  } catch (error) {
    const { cause, message } = error as Error
    return cause instanceof Error ? cause.message : message
  }
}

/** Another number in what is reserved, around the application. */
const reserveInstead = async (packs: number) =>
  refused(async () =>
    server.database.current.execute(sql`
      WITH gone AS (DELETE FROM reservation.reservation_line RETURNING *)
      INSERT INTO reservation.reservation_line
        (reservation_id, request_id, request_line_id, response_id, product_id, quantity)
      SELECT reservation_id, request_id, request_line_id, response_id, product_id, ${packs}::int
      FROM gone`),
  )

describe('only some of the packs', () => {
  it('FR-RSP-002 the patient sees the number, accepts it, and only that is reserved', async () => {
    const requestId = await patient.ask(medicine, 3)
    expect((await answerWith(one, await one.some(2))).status).toBe(200)
    const offered = { medicine, packs: 2 }
    expect(await one.board()).toMatchObject([{ lines: [{ answer: 'partial', offered }] }])
    expect(await patient.requests()).toMatchObject([
      { offers: [{ lines: [{ answer: 'partial', offered }] }] },
    ])
    const body = await patient.reserveBody(requestId, one)
    const [accepted] = body.accepted ?? []
    if (!accepted) throw new Error('Expected something to accept')
    for (const wrong of [[], [{ ...accepted, packs: 3 }], [{ ...accepted, packs: 1 }]]) {
      const attempt = patient.send('/v1/reservations', { ...body, accepted: wrong })
      expect(await refusal(attempt)).toEqual(CHANGED)
    }
    await patient.reserve(requestId, one)
    expect(await patient.reservations()).toMatchObject([{ medicines: [offered] }])
    expect(await one.reservations()).toMatchObject([{ medicines: [offered] }])
  })

  it('FR-RSP-002 is at least one pack, and fewer than the patient asked for', async () => {
    await patient.ask(medicine, 3)
    for (const packs of [0, 3, 4]) {
      expect(await refusal(answerWith(one, await one.some(packs)))).toEqual(DOES_NOT_FIT)
    }
    expect((await answerWith(one, await one.some(1))).status).toBe(200)
  })

  it('FR-RSP-002 does not exist for one pack, and not for a typed name', async () => {
    await patient.ask(medicine)
    expect(await refusal(answerWith(one, await one.some(1)))).toEqual(DOES_NOT_FIT)
    await patient.askTyped({ name: 'Zorvaqil' }, 3)
    expect(await refusal(answerWith(one, await one.some(1)))).toEqual(DOES_NOT_FIT)
  })

  it('FR-RSP-011 FR-RES-003 a smaller number afterwards must be accepted again', async () => {
    const requestId = await patient.ask(medicine, 3)
    await one.answer('available')
    const all = await patient.reserveBody(requestId, one)
    expect(all.accepted).toBeUndefined()
    expect((await changeTo(one, await one.some(2))).status).toBe(200)
    // Not shown yet, so it says no more than for a pharmacy that has nothing (INV-11).
    expect(await refusal(patient.send('/v1/reservations', all))).toEqual(NOT_OFFERED)
    const some = await patient.reserveBody(requestId, one)
    expect(await refusal(patient.send('/v1/reservations', all))).toEqual(CHANGED)
    expect((await changeTo(one, await one.some(1))).status).toBe(200)
    await patient.requests()
    expect(await refusal(patient.send('/v1/reservations', some))).toEqual(CHANGED)
    await patient.reserve(requestId, one)
    expect(await one.reservations()).toMatchObject([{ medicines: [{ packs: 1 }] }])
  })

  it('FR-RSP-011 FR-RES-003 a larger number afterwards must be accepted again too', async () => {
    const requestId = await patient.ask(medicine, 3)
    await answerWith(one, await one.some(2))
    const some = await patient.reserveBody(requestId, one)
    await one.change('available')
    await patient.requests()
    // The patient has read "2 packs", so three are not reserved.
    expect(await refusal(patient.send('/v1/reservations', some))).toEqual(CHANGED)
    await patient.reserve(requestId, one)
    expect(await one.reservations()).toMatchObject([{ medicines: [{ packs: 3 }] }])
  })

  it('FR-RSP-012 the same number again is not a change', async () => {
    await patient.ask(medicine, 3)
    await answerWith(one, await one.some(2))
    const answeredAt = async () => (await patient.requests())[0]?.offers[0]?.lines[0]?.answeredAt
    const before = await answeredAt()
    expect((await changeTo(one, await one.some(2))).status).toBe(200)
    expect(await answeredAt()).toBe(before)
    expect((await changeTo(one, await one.some(1))).status).toBe(200)
    expect(await answeredAt()).not.toBe(before)
  })

  it('FR-RSP-022 counts as a medicine that the pharmacy has', async () => {
    await patient.ask([medicine, other], 3)
    await one.answer(['available', 'unavailable'])
    const [, second] = (await two.board())[0]?.lines ?? []
    await answerWith(two, await two.some(1), { lineId: second?.id ?? '', answer: 'available' })
    const [request] = await patient.requests()
    expect(request?.offers.map(({ pharmacy, lines }) => [pharmacy.id, lines.length])).toEqual([
      [two.id, 2],
      [one.id, 1],
    ])
  })

  it('INV-05 INV-09 INV-27 the database refuses the same around the application', async () => {
    const requestId = await patient.ask(medicine, 3)
    const add = async (product: string, packs: number) =>
      refused(async () =>
        server.database.current.execute(sql`
          INSERT INTO discovery.response
            (request_id, request_line_id, pharmacy_id, status, product_id, quantity, answered_by)
          SELECT l.request_id, l.id, ${two.id}, 'PARTIAL', ${product}::uuid, ${packs}::int,
            ${memberOf(two)}
          FROM discovery.request_line l WHERE l.request_id = ${requestId}`),
      )
    expect(await add(medicine.id, 3)).toContain('FR-RSP-014')
    expect(await add(medicine.id, 0)).toContain('response_quantity_check')
    expect(await add(other.id, 1)).toContain('FR-RSP-014')

    await answerWith(one, await one.some(2))
    await patient.reserve(requestId, one)
    expect(await reserveInstead(3)).toContain('INV-27')
  })
})
