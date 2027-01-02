import { foundMedicines } from '@dawa/contracts'
import { request, response } from '@dawa/database/discovery'
import { eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { EndOverdueRequestsHandler } from '@/modules/discovery/application/commands/end-overdue-requests.handler.js'
import { PharmacyReservations } from '@/modules/reservation/application/facades/pharmacy-reservations.js'

import { asking, Patient, refusal, sampleData } from './people.js'
import { bySystem, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

const ALREADY = { status: 409, code: 'already-reserved' }
const NOT_OFFERED = { status: 409, code: 'not-offered' }
const WRONG_STATE = { status: 409, code: 'wrong-state' }
const INVALID = { status: 400, code: 'request-invalid' }
const [YES, NO] = ['available', 'unavailable'] as const

let server: TestServer
let wanted: Medicine[]
let one: Pharmacy
let two: Pharmacy
let three: Pharmacy
let patient: Patient

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  wanted = medicines.slice(0, 3)
  ;[one, two, three] = pharmacies
})
beforeEach(async () => {
  await resetDemo(server.url)
  patient = new Patient(server)
})
afterAll(async () => server.stop())

async function rowOf(requestId: string) {
  const [row] = await server.database.current
    .select()
    .from(request)
    .where(eq(request.id, requestId))
  return { state: row?.state, reopened: row?.reopened }
}
const stateOf = async (requestId: string) => (await rowOf(requestId)).state

/** Instead of waiting: the hour of this request is over. */
async function endTime(requestId: string): Promise<void> {
  await server.database.current.execute(sql`
    UPDATE discovery.request
    SET submitted_at = submitted_at - interval '2 hours', expires_at = now()
    WHERE id = ${requestId}`)
  await server.database.current.execute(sql`
    UPDATE discovery.broadcast SET answer_until = now() WHERE request_id = ${requestId}`)
}
const clock = async (): Promise<void> => server.app.get(EndOverdueRequestsHandler).execute()

async function codeOf(reservationId: string): Promise<string> {
  const found = (await patient.reservations()).find(({ id }) => id === reservationId)
  return found?.pickupCode ?? ''
}
const lineIds = async (): Promise<string[]> =>
  (await patient.requests())[0]?.lines.map(({ id }) => id) ?? []

describe('asking for several medicines', () => {
  it('FR-REQ-001 keeps their order, and every pharmacy sees the same', async () => {
    const backwards = wanted.toReversed()
    const requestId = await patient.ask(backwards, 2)
    const lines = backwards.map((medicine) => ({ medicine, packs: 2 }))
    expect(await patient.requests()).toMatchObject([{ id: requestId, lines }])
    for (const pharmacy of [one, two]) {
      expect(await pharmacy.board()).toMatchObject([
        { lines: lines.map((line) => ({ ...line, answer: null })) },
      ])
    }
  })

  it('P-05 not more than five, FR-REQ-003 none twice, and nothing is stored', async () => {
    const { medicines } = foundMedicines.parse(
      JSON.parse(await patient.read('/v1/medicines?text=insulin')),
    )
    const six = medicines.slice(0, 6)
    expect(six).toHaveLength(6)
    const [first] = six
    if (!first) throw new Error('Expected a medicine')
    const tooMany = patient.send('/v1/requests', asking(six))
    expect(await refusal(tooMany)).toEqual({ status: 400, code: 'too-many-medicines' })
    const twice = patient.send('/v1/requests', asking([first, first]))
    expect(await refusal(twice)).toEqual({ status: 400, code: 'medicine-twice' })
    expect(await refusal(patient.send('/v1/requests', { lines: [] }))).toEqual(INVALID)
    expect(await patient.requests()).toEqual([])
    await patient.ask(six.slice(0, 5))
  })

  it('INV-09 one medicine that cannot be asked for stops the whole request', async () => {
    const { lines } = asking(wanted)
    const unknown = { medicineId: '00000000-0000-4000-8000-000000000000', packs: 1 }
    const attempt = patient.send('/v1/requests', { lines: [...lines, unknown] })
    expect(await refusal(attempt)).toEqual({ status: 404, code: 'not-found' })
    expect(await one.board()).toEqual([])
  })

  it('FR-REQ-011 INV-03 both sides see the same reference, and it opens nothing', async () => {
    const requestId = await patient.ask(wanted)
    const [own] = await patient.requests()
    expect(own?.reference).toMatch(/^R-[A-HJKMNP-Z2-9]{5}$/u)
    expect(await one.board()).toMatchObject([{ reference: own?.reference }])
    expect(await one.read(`${one.path}/broadcasts`)).not.toContain(requestId)
    const attempt = patient.send(`/v1/requests/${own?.reference}/close`)
    expect(await refusal(attempt)).toEqual(INVALID)
  })
})

describe('answering for several medicines', () => {
  it('FR-RSP-004 needs one answer for each of them', async () => {
    await patient.ask(wanted)
    const path = await one.answerPath()
    const { answers } = await one.answerBody(YES)
    const [first, second] = answers
    if (!first || !second) throw new Error('Expected three medicines')
    const wrong = [
      [first],
      [first, second, second],
      [first, second, { lineId: first.lineId, answer: NO }],
      [first, second, { lineId: '00000000-0000-4000-8000-000000000000', answer: YES }],
    ]
    for (const each of wrong) {
      expect(await refusal(one.send(path, { answers: each }))).toEqual(INVALID)
    }
    expect(await patient.requests()).toMatchObject([{ progress: { answered: 0 }, offers: [] }])
  })

  it('FR-RSP-022 the pharmacy with the most medicines comes first', async () => {
    await patient.ask(wanted)
    await one.answer([YES, NO, NO])
    await two.answer([YES, YES, NO])
    await three.answer(NO)
    const [own] = await patient.requests()
    const [first, second] = own?.lines ?? []
    expect(own).toMatchObject({ progress: { asked: 3, answered: 3 } })
    expect(own?.offers).toMatchObject([
      { pharmacy: { number: two.number }, lines: [{ id: first?.id }, { id: second?.id }] },
      { pharmacy: { number: one.number }, lines: [{ id: first?.id }] },
    ])
    // Who has nothing stays without a name.
    expect(JSON.stringify(own)).not.toContain(three.id)
  })

  it('FR-RSP-011 one medicine is corrected, and the others keep their answer', async () => {
    await patient.ask(wanted)
    await one.answer(YES)
    await patient.requests()
    await one.change(NO, 1)
    expect(await one.board()).toMatchObject([
      { lines: [{ answer: YES }, { answer: NO }, { answer: YES }] },
    ])
    const ids = await lineIds()
    expect(await patient.requests()).toMatchObject([
      {
        progress: { answered: 1 },
        offers: [{ lines: [{ id: ids[0] }, { id: ids[2] }] }],
        earlierOffers: [{ lineId: ids[1], pharmacy: { number: one.number } }],
      },
    ])
  })

  it('INV-07 a medicine can be corrected while another one of the request is reserved', async () => {
    const requestId = await patient.ask(wanted)
    await one.answer(YES)
    await two.answer(YES)
    await patient.reserve(requestId, one, [0])
    expect(await refusal(one.tryToChange(NO, 0))).toEqual(WRONG_STATE)
    await one.change(NO, 1)
    // Reserved elsewhere: pharmacy two is not told, and may correct itself.
    await two.change(NO, 0)
    expect(await patient.reservations()).toMatchObject([{ state: 'pending' }])
  })
})

describe('reserving a part', () => {
  it('two pharmacies each supply a part, and no medicine is reserved twice', async () => {
    const requestId = await patient.ask(wanted, 2)
    await one.answer([YES, YES, NO])
    await two.answer([NO, YES, YES])
    const ids = await lineIds()

    const first = await patient.reserve(requestId, one)
    expect(await stateOf(requestId)).toBe('OPEN')
    // Pharmacy two has the second medicine as well, but that is reserved now.
    expect(await refusal(patient.tryToReserve(requestId, two))).toEqual(ALREADY)
    expect(await patient.reservations()).toHaveLength(1)
    const second = await patient.reserve(requestId, two, [2])
    expect(await stateOf(requestId)).toBe('SATISFIED')

    const own = await patient.reservations()
    expect(own.find(({ id }) => id === first)?.lineIds.toSorted()).toEqual(
      ids.slice(0, 2).toSorted(),
    )
    expect(own.find(({ id }) => id === second)?.lineIds).toEqual([ids[2]])

    for (const [pharmacy, id, medicines] of [
      [one, first, wanted.slice(0, 2)],
      [two, second, wanted.slice(2)],
    ] as const) {
      expect(await pharmacy.reservations()).toMatchObject([{ id }])
      await pharmacy.setAside(id)
      const code = await codeOf(id)
      const found = await pharmacy.lookUp(code)
      expect(found.reservationId).toBe(id)
      // Every medicine of the reservation, and none that is reserved elsewhere.
      expect(found.medicines).toHaveLength(medicines.length)
      expect(found.medicines).toEqual(
        expect.arrayContaining(
          medicines.map((medicine) => ({ medicine, packs: 2, isKeptBack: false })),
        ),
      )
      await pharmacy.collect(id, code)
    }
    expect(await patient.reservations()).toMatchObject([
      { state: 'collected' },
      { state: 'collected' },
    ])
    await endTime(requestId)
    await clock()
    expect(await stateOf(requestId)).toBe('CLOSED')
  })

  it('INV-27 not together with a medicine that the pharmacy does not have', async () => {
    const requestId = await patient.ask(wanted)
    await one.answer([YES, NO, YES])
    expect(await refusal(patient.tryToReserve(requestId, one, [0, 1]))).toEqual(NOT_OFFERED)
    expect(await patient.reservations()).toEqual([])
    expect(await stateOf(requestId)).toBe('OPEN')
  })

  it('INV-11 an offer that was never shown cannot be found by trying', async () => {
    const requestId = await patient.ask(wanted)
    const body = { requestId, lineIds: await lineIds() }
    await one.answer(YES)
    for (const pharmacy of [one, three]) {
      const attempt = patient.send('/v1/reservations', { ...body, pharmacyId: pharmacy.id })
      expect(await refusal(attempt)).toEqual(NOT_OFFERED)
    }
  })

  it('FR-REQ-040 what is reserved goes on when the patient needs nothing else', async () => {
    const requestId = await patient.ask(wanted)
    await one.answer([YES, NO, NO])
    const id = await patient.reserve(requestId, one)
    await patient.close(requestId)
    expect(await two.board()).toMatchObject([{ closed: true }])
    await one.setAside(id)
    await one.collect(id, await codeOf(id))
    expect(await patient.reservations()).toMatchObject([{ state: 'collected' }])
  })

  it('FR-REQ-040 a request that the patient closed does not open after a failed hold', async () => {
    const requestId = await patient.ask(wanted)
    await one.answer([YES, NO, NO])
    const id = await patient.reserve(requestId, one)
    await patient.close(requestId)
    await one.decline(id, 'out-of-stock')
    expect(await stateOf(requestId)).toBe('CLOSED')
    expect(await patient.requests()).toMatchObject([{ closed: true }])
  })
})

describe('when one of several reservations fails', () => {
  let requestId: string
  let atOne: string
  let atTwo: string

  /** The first medicine at pharmacy one, the second at pharmacy two; both have all of them. */
  beforeEach(async () => {
    requestId = await patient.ask(wanted.slice(0, 2))
    await one.answer(YES)
    await two.answer(YES)
    atOne = await patient.reserve(requestId, one, [0])
    atTwo = await patient.reserve(requestId, two, [1])
  })

  it('FR-RES-009 only its medicines are not offered there any more', async () => {
    expect(await stateOf(requestId)).toBe('SATISFIED')
    await one.decline(atOne, 'out-of-stock')
    expect(await stateOf(requestId)).toBe('OPEN')
    expect(await one.board()).toMatchObject([{ lines: [{ answer: NO }, { answer: YES }] }])
    expect(await patient.reservations()).toMatchObject([{ id: atTwo, state: 'pending' }])
    // The first medicine is free again, so pharmacy two can supply that one too.
    await patient.reserve(requestId, two, [0])
    expect(await stateOf(requestId)).toBe('SATISFIED')
  })

  it('FR-REQ-045 also after the hour, and the other one is still held', async () => {
    await endTime(requestId)
    await clock()
    expect(await stateOf(requestId)).toBe('HOLDING')
    await one.decline(atOne, 'other')
    expect(await rowOf(requestId)).toEqual({ state: 'OPEN', reopened: 1 })
    await endTime(requestId)
    await clock()
    expect(await stateOf(requestId)).toBe('HOLDING')
    await two.setAside(atTwo)
    await two.collect(atTwo, await codeOf(atTwo))
    expect(await stateOf(requestId)).toBe('CLOSED')
  })

  it('FR-REQ-042 cancelling one after the hour leaves the other one', async () => {
    await endTime(requestId)
    await clock()
    await patient.cancel(atOne)
    expect(await stateOf(requestId)).toBe('HOLDING')
    await patient.cancel(atTwo)
    expect(await stateOf(requestId)).toBe('CLOSED')
  })

  it('FR-REQ-042 an end that waited for the lock may have begun a moment before the time', async () => {
    await two.decline(atTwo, 'other')
    await endTime(requestId)
    await clock()
    expect(await stateOf(requestId)).toBe('HOLDING')
    // As a transaction sees it that began just before the hour was over.
    await server.database.current.execute(
      sql`UPDATE discovery.request SET expires_at = now() + interval '1 minute' WHERE id = ${requestId}`,
    )
    await patient.cancel(atOne)
    expect(await stateOf(requestId)).toBe('CLOSED')
  })

  it('P-66 failing while there is enough time uses up nothing', async () => {
    await one.decline(atOne, 'other')
    await two.decline(atTwo, 'other')
    expect(await rowOf(requestId)).toEqual({ state: 'OPEN', reopened: 0 })
  })

  it('P-66 three early refusals leave all the time after the hour', async () => {
    const wish = await patient.ask([wanted[0]!])
    for (const pharmacy of [one, two, three]) await pharmacy.answer(YES)
    for (const pharmacy of [one, two, three]) {
      await pharmacy.decline(await patient.reserve(wish, pharmacy), 'other')
    }
    expect(await rowOf(wish)).toEqual({ state: 'OPEN', reopened: 0 })
    await one.change(YES)
    const last = await patient.reserve(wish, one)
    await endTime(wish)
    await clock()
    await one.decline(last, 'other')
    expect(await rowOf(wish)).toEqual({ state: 'OPEN', reopened: 1 })
  })

  it('P-66 a pharmacy that stops with two reservations uses up one reopening', async () => {
    await two.decline(atTwo, 'other')
    await patient.reserve(requestId, one, [1])
    await endTime(requestId)
    await clock()
    await bySystem(server, async () =>
      server.database.transaction(async () => server.app.get(PharmacyReservations).endAt(one.id)),
    )
    expect(await rowOf(requestId)).toEqual({ state: 'OPEN', reopened: 1 })
    expect(await patient.ended()).toHaveLength(3)
  })
})

/** The reason why the database refused a statement. */
const refused = async (statement: ReturnType<typeof sql>): Promise<string> => {
  try {
    await server.database.current.execute(statement)
  } catch (error) {
    return (error as { cause: Error }).cause.message
  }
  return 'accepted'
}
const move = (requestId: string, state: string) =>
  refused(sql`UPDATE discovery.request SET state = ${state} WHERE id = ${requestId}`)

describe('what the database refuses by itself', () => {
  it('FR-REQ-041 "satisfied" while a medicine is free, and "open" when none is', async () => {
    const requestId = await patient.ask(wanted.slice(0, 2))
    await one.answer(YES)
    await patient.reserve(requestId, one, [0])
    expect(await move(requestId, 'SATISFIED')).toContain('FR-REQ-041')
    await patient.reserve(requestId, one, [1])
    expect(await move(requestId, 'OPEN')).toContain('FR-REQ-041')
  })

  it('FR-REQ-042 "closed" by time while a medicine still waits', async () => {
    const requestId = await patient.ask(wanted.slice(0, 2))
    await one.answer(YES)
    await patient.reserve(requestId, one, [0])
    await endTime(requestId)
    expect(await move(requestId, 'CLOSED')).toContain('FR-REQ-042')
  })

  it('INV-11 to reserve an offer that the patient was not shown', async () => {
    const requestId = await patient.ask(wanted.slice(0, 1))
    await one.answer(YES)
    const unseen = sql`
      WITH v AS (
        INSERT INTO reservation.reservation
          (request_id, patient_id, pharmacy_id, pickup_code, confirm_by, param_version)
        SELECT id, patient_id, ${one.id}, 'ZZZZZZ', now(), param_version
        FROM discovery.request WHERE id = ${requestId} RETURNING id)
      INSERT INTO reservation.reservation_line
        (reservation_id, request_id, request_line_id, response_id, product_id, quantity)
      SELECT v.id, l.request_id, l.id, a.id, l.product_id, 1
      FROM v, discovery.request_line l
      JOIN discovery.response a ON a.request_line_id = l.id
      WHERE l.request_id = ${requestId} AND a.pharmacy_id = ${one.id}`
    expect(await refused(unseen)).toContain('INV-27')
    await patient.requests()
    await bySystem(server, async () =>
      server.database.transaction(async () => server.database.current.execute(unseen)),
    )
    expect(await patient.reservations()).toHaveLength(1)
  })

  it('INV-11 to forget that an offer was shown, or to show one twice', async () => {
    await patient.ask(wanted)
    await one.answer(YES)
    await patient.requests()
    const shown = eq(response.pharmacyId, one.id)
    for (const value of [sql`NULL`, sql`now() + interval '1 hour'`]) {
      const again = sql`UPDATE discovery.response SET shown_at = ${value} WHERE ${shown}`
      expect(await refused(again)).toContain('FR-RSP-012')
    }
  })
})
