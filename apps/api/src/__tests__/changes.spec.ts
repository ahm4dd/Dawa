import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { asking, Patient, refusal, sampleData } from './people.js'
import { bySystem, openStream, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

const WRONG_STATE = { status: 409, code: 'wrong-state' }
const NOT_FOUND = { status: 404, code: 'not-found' }
const UNKNOWN = '00000000-0000-4000-8000-000000000000'

let server: TestServer
let insulin: Medicine
let another: Medicine
let one: Pharmacy
let two: Pharmacy
let three: Pharmacy
let patient: Patient

const reset = async () => resetDemo(server.url)

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  insulin = medicines[0] as Medicine
  another = medicines[1] as Medicine
  ;[one, two, three] = pharmacies
})
beforeEach(async () => {
  await reset()
  patient = new Patient(server)
})
afterAll(async () => server.stop())

/** Pharmacies one and two have it, and the patient has reserved it at pharmacy one. */
async function reserved(): Promise<{ requestId: string; id: string }> {
  const requestId = await patient.ask(insulin, 2)
  await one.answer('available')
  await two.answer('available')
  return { requestId, id: await patient.reserve(requestId, one) }
}

async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  const result = (await server.database.current.execute(query)) as unknown as { rows: T[] }
  return result.rows
}

/** Every body that this pharmacy can read. */
async function readsOf(pharmacy: Pharmacy): Promise<string> {
  const paths = ['broadcasts', 'reservations', 'reservations/ended', 'profile']
  const bodies = await Promise.all(
    paths.map(async (path) => pharmacy.read(`${pharmacy.path}/${path}`)),
  )
  return bodies.join('\n')
}

/** Every body that this patient can read. */
async function readsOfPatient(person: Patient): Promise<string> {
  const paths = ['requests', 'reservations', 'reservations/ended', 'medicines']
  const bodies = await Promise.all(paths.map(async (path) => person.read(`/v1/${path}`)))
  return bodies.join('\n')
}

/** Newest first, as the lists show them. */
async function askedAndClosed(person: Patient, count: number): Promise<string[]> {
  const ids: string[] = []
  for (let each = 0; each < count; each += 1) {
    const id = await person.ask(insulin)
    await person.close(id)
    await person.longAgo()
    ids.unshift(id)
  }
  return ids
}

describe('the patient cancels a reservation', () => {
  it('FR-RES-017 FR-REQ-041 before it is set aside, and reserves somewhere else', async () => {
    const { requestId, id } = await reserved()
    await patient.cancel(id)
    expect(await patient.reservations()).toEqual([])
    expect(await patient.ended()).toMatchObject([
      { id, requestId, state: 'cancelled', pharmacy: { id: one.id, number: 1 } },
    ])
    expect(await one.reservations()).toEqual([])
    expect(await one.ended()).toMatchObject([
      { id, medicines: [{ medicine: insulin, packs: 2 }], state: 'cancelled' },
    ])
    expect(await patient.reserve(requestId, two)).not.toBe(id)
    expect(await patient.reservations()).toMatchObject([{ requestId, state: 'pending' }])
  })

  it('FR-RES-017 INV-15 after it is set aside, and the code stops working', async () => {
    const { requestId, id } = await reserved()
    await one.setAside(id)
    const [confirmed] = await patient.reservations()
    const code = confirmed?.pickupCode ?? ''
    expect(await one.lookUp(code)).toMatchObject({ reservationId: id })

    await patient.cancel(id)
    const unknown = { status: 404, code: 'code-unknown' }
    expect(await refusal(one.send(`${one.path}/pickup-lookup`, { code }))).toEqual(unknown)
    expect(await refusal(one.send(`${one.path}/reservations/${id}/collect`, { code }))).toEqual(
      unknown,
    )
    // Pharmacy one still has it, so the patient may come back.
    await patient.reserve(requestId, one)
  })

  it('INV-08 only once, not after collection, and only the own one', async () => {
    const { id } = await reserved()
    const cancel = `/v1/reservations/${id}/cancel`
    expect(await refusal(new Patient(server).send(cancel))).toEqual(NOT_FOUND)
    expect(await refusal(patient.send(`/v1/reservations/${UNKNOWN}/cancel`))).toEqual(NOT_FOUND)
    await patient.cancel(id)
    expect(await refusal(patient.send(cancel))).toEqual(WRONG_STATE)
    for (const [path, body] of [
      ['confirm', {}],
      ['decline', { reason: 'other' }],
    ] as const) {
      const attempt = one.send(`${one.path}/reservations/${id}/${path}`, body)
      expect(await refusal(attempt)).toEqual(WRONG_STATE)
    }

    await patient.longAgo()
    const second = await reserved()
    await one.setAside(second.id)
    const [confirmed] = await patient.reservations()
    await one.collect(second.id, confirmed?.pickupCode ?? '')
    expect(await refusal(patient.send(`/v1/reservations/${second.id}/cancel`))).toEqual(WRONG_STATE)
  })
})

describe('lists', () => {
  it('put the newest first, and an ended reservation never hides the current one', async () => {
    const { requestId, id: first } = await reserved()
    await patient.cancel(first)
    const second = await patient.reserve(requestId, one)
    await one.decline(second, 'other')
    const third = await patient.reserve(requestId, two)
    expect((await patient.ended()).map(({ id }) => id)).toEqual([second, first])
    expect((await one.ended()).map(({ id }) => id)).toEqual([second, first])
    expect((await patient.reservations()).map(({ id }) => id)).toEqual([third])

    await patient.longAgo()
    const newer = await patient.ask(insulin)
    await two.answer('available')
    const fourth = await patient.reserve(newer, two)
    expect((await patient.requests()).map(({ id }) => id)).toEqual([newer, requestId])
    expect((await patient.reservations()).map(({ id }) => id)).toEqual([fourth, third])
  })

  it('FR-RES-011 the patient sees all that still runs, however many newer ones are over', async () => {
    const collecting = await patient.ask([insulin, another])
    await one.answer('available')
    const reservationId = await patient.reserve(collecting, one, [0])
    await one.setAside(reservationId)
    // Only the second medicine is over: the first one still waits for the patient.
    await patient.close(collecting)
    const waiting = await patient.ask(insulin)
    await patient.longAgo()

    const over = await askedAndClosed(patient, 21)
    expect((await patient.requests()).map(({ id }) => id)).toEqual([
      ...over.slice(0, 20),
      waiting,
      collecting,
    ])
    const [kept, ...rest] = await patient.reservations()
    expect(kept).toMatchObject({ id: reservationId, state: 'confirmed' })
    expect(kept?.pickupCode).toBeTruthy()
    expect(rest).toEqual([])
  })

  it('FR-RSP-001 FR-REQ-043 a pharmacy sees every open request, also one reserved elsewhere', async () => {
    const elsewhere = new Patient(server)
    const taken = await elsewhere.ask(insulin)
    await two.answer('available')
    await elsewhere.reserve(taken, two)
    const waiting = await patient.ask(insulin)
    const open = await one.board()
    expect(open.map(({ closed }) => closed)).toEqual([false, false])

    await askedAndClosed(new Patient(server), 51)
    const board = await one.board()
    expect(board).toHaveLength(52)
    // Leaving the list earlier would tell of the reservation.
    expect(board.filter(({ closed }) => !closed)).toEqual(open)

    // It can still be answered, and the patient hears of it.
    expect((await one.tryToAnswer('available', open[0]?.id)).status).toBe(200)
    const seen = (await patient.requests()).find(({ id }) => id === waiting)
    expect(seen?.offers.map(({ pharmacy }) => pharmacy.id)).toEqual([one.id])
  })
})

describe('the patient closes a request', () => {
  it('FR-REQ-040 FR-REQ-043 every pharmacy sees the same, and nothing more happens', async () => {
    const requestId = await patient.ask(insulin)
    await one.answer('available')
    await patient.close(requestId)
    expect(await patient.requests()).toMatchObject([{ id: requestId, closed: true }])
    for (const pharmacy of [one, two, three]) {
      expect(await pharmacy.board()).toMatchObject([{ closed: true }])
    }

    expect(await refusal(two.tryToAnswer('available'))).toEqual(WRONG_STATE)
    const change = one.tryToChange('unavailable')
    expect(await refusal(change)).toEqual(WRONG_STATE)
    const reserve = patient.tryToReserve(requestId, one)
    expect(await refusal(reserve)).toEqual(WRONG_STATE)
    expect(await refusal(patient.send(`/v1/requests/${requestId}/close`))).toEqual(WRONG_STATE)
  })

  it('FR-REQ-040 not while something is reserved or after it is collected', async () => {
    const { requestId, id } = await reserved()
    const close = `/v1/requests/${requestId}/close`
    const taken = { status: 409, code: 'already-reserved' }
    expect(await refusal(patient.send(close))).toEqual(taken)
    await one.setAside(id)
    const [confirmed] = await patient.reservations()
    await one.collect(id, confirmed?.pickupCode ?? '')
    expect(await refusal(patient.send(close))).toEqual(taken)
  })

  it('FR-REQ-040 also after a cancelled reservation, but nobody else can', async () => {
    const { requestId, id } = await reserved()
    await patient.cancel(id)
    const stranger = new Patient(server).send(`/v1/requests/${requestId}/close`)
    expect(await refusal(stranger)).toEqual(NOT_FOUND)
    await patient.close(requestId)
    expect(await patient.requests()).toMatchObject([{ closed: true }])
  })

  it('FR-REQ-043 no pharmacy can tell a reservation elsewhere from a waiting request', async () => {
    const { id } = await reserved()
    const waiting = await three.board()
    expect(waiting).toMatchObject([{ lines: [{ answer: null }], closed: false }])
    await one.setAside(id)
    expect(await three.board()).toEqual(waiting)
    await patient.cancel(id)
    expect(await three.board()).toEqual(waiting)
  })
})

describe('the pharmacy cannot hold it', () => {
  it.each(['out-of-stock', 'cannot-hold', 'other'] as const)(
    'FR-RES-007 FR-RES-009 because of %s: no longer offered, and the request opens again',
    async (reason) => {
      const { requestId, id } = await reserved()
      await one.decline(id, reason)
      expect(await rows(sql`SELECT decline_reason FROM reservation.reservation`)).toEqual([
        { decline_reason: reason.toUpperCase().replaceAll('-', '_') },
      ])
      expect(await patient.reservations()).toEqual([])
      expect(await patient.ended()).toMatchObject([{ id, requestId, state: 'declined' }])
      expect(await patient.requests()).toMatchObject([
        { progress: { answered: 2 }, offers: [{ pharmacy: { id: two.id } }], closed: false },
      ])
      expect(await one.board()).toMatchObject([{ lines: [{ answer: 'unavailable' }] }])
      expect(await one.ended()).toMatchObject([{ id, state: 'declined' }])

      const again = patient.tryToReserve(requestId, one)
      expect(await refusal(again)).toEqual({ status: 409, code: 'not-offered' })
      await patient.reserve(requestId, two)
    },
  )

  it('FR-RES-007 only its own, only while pending, and only with a known reason', async () => {
    const { id } = await reserved()
    const path = `reservations/${id}/decline`
    const body = { reason: 'other' }
    expect(await refusal(two.send(`${two.path}/${path}`, body))).toEqual(WRONG_STATE)
    for (const bad of [{}, { reason: 'too expensive' }, { ...body, note: 'x' }]) {
      const attempt = one.send(`${one.path}/${path}`, bad)
      expect(await refusal(attempt)).toEqual({ status: 400, code: 'request-invalid' })
    }
    await one.setAside(id)
    expect(await refusal(one.send(`${one.path}/${path}`, body))).toEqual(WRONG_STATE)
    expect(await patient.reservations()).toMatchObject([{ state: 'confirmed' }])
  })
})

describe('the pharmacy changes its answer', () => {
  it('FR-RSP-011 FR-RSP-013 in both directions, while the request is open', async () => {
    const requestId = await patient.ask(insulin, 2)
    await one.answer('unavailable')
    await one.change('available')
    expect(await patient.requests()).toMatchObject([
      { progress: { answered: 1 }, offers: [{ pharmacy: { id: one.id } }] },
    ])
    await one.change('unavailable')
    expect(await patient.requests()).toMatchObject([{ progress: { answered: 1 }, offers: [] }])
    const reserve = patient.tryToReserve(requestId, one)
    expect(await refusal(reserve)).toEqual({ status: 409, code: 'not-offered' })
  })

  it('FR-RSP-012 the old answers stay as history, and the same answer again is no change', async () => {
    await patient.ask(insulin, 2)
    await one.answer('available')
    await one.change('unavailable')
    await one.change('unavailable')
    expect(
      await rows(sql`
        SELECT status, quantity, superseded_at IS NOT NULL AS old
        FROM discovery.response ORDER BY created_at`),
    ).toEqual([
      { status: 'AVAILABLE', quantity: 2, old: true },
      { status: 'UNAVAILABLE', quantity: null, old: false },
    ])
  })

  it('INV-07 not while the medicine is reserved here, but again after that', async () => {
    const { id } = await reserved()
    expect(await refusal(one.tryToChange('unavailable'))).toEqual(WRONG_STATE)
    await one.setAside(id)
    expect(await refusal(one.tryToChange('unavailable'))).toEqual(WRONG_STATE)
    await patient.cancel(id)
    await one.change('unavailable')
    expect(await one.board()).toMatchObject([{ lines: [{ answer: 'unavailable' }] }])
  })

  it('INV-07 not while the request is satisfied, without saying why', async () => {
    await reserved()
    const elsewhere = await two.tryToChange('unavailable')
    const here = await one.tryToChange('unavailable')
    const { instance: _a, ...first } = (await elsewhere.json()) as Record<string, unknown>
    const { instance: _b, ...second } = (await here.json()) as Record<string, unknown>
    expect(first).toEqual(second)
    expect(JSON.stringify(first)).not.toMatch(/reserv/iu)
  })

  it('FR-RSP-010 only if it was asked and has answered', async () => {
    await patient.ask(insulin)
    const path = await one.changePath()
    expect(await refusal(one.tryToChange('available'))).toEqual(WRONG_STATE)
    const foreign = path.replace(one.id, two.id)
    expect(await refusal(two.send(foreign, await one.changeBody('available')))).toEqual(NOT_FOUND)
  })
})

describe('the pharmacy pauses', () => {
  it.each([15, 30, 60] as const)('FR-PHA-020 FR-PHA-023 for %i minutes', async (minutes) => {
    // The database decides about time, and its clock is not always equal to the clock of this test.
    const [clock] = await rows<{ now: string }>(
      sql`SELECT date_trunc('milliseconds', clock_timestamp())::text AS now`,
    )
    const before = Date.parse(clock?.now ?? '')
    await one.pause(minutes)
    const { pause } = await one.profile()
    const left = Date.parse(pause?.until ?? '') - before
    expect(left).toBeGreaterThanOrEqual(minutes * 60_000)
    expect(left).toBeLessThan(minutes * 60_000 + 10_000)
    await one.resume()
    expect((await one.profile()).pause).toBeNull()
  })

  it('FR-PHA-020 until resumed, and refuses other lengths', async () => {
    await one.pause(15)
    await one.pause(null)
    expect((await one.profile()).pause).toEqual({ until: null })
    for (const body of [{}, { minutes: 20 }, { minutes: '15' }]) {
      expect(await refusal(one.send(`${one.path}/pause`, body))).toEqual({
        status: 400,
        code: 'request-invalid',
      })
    }
    for (const path of ['pause', 'resume']) {
      const attempt = one.send(`/v1/pharmacies/${UNKNOWN}/${path}`, { minutes: 15 })
      expect(await refusal(attempt)).toEqual({ status: 403, code: 'forbidden' })
    }
  })

  it('FR-PHA-022 INV-01 gets no new requests, but still reservations and old requests', async () => {
    const requestId = await patient.ask(insulin)
    await one.answer('available')
    await one.pause(null)

    const other = new Patient(server)
    await other.ask(insulin)
    expect(await one.board()).toHaveLength(1)
    expect(await two.board()).toHaveLength(2)
    expect(await other.requests()).toMatchObject([{ progress: { asked: 2 } }])

    const id = await patient.reserve(requestId, one)
    expect(await one.reservations()).toMatchObject([{ id }])
    await one.setAside(id)
    // Requests that were missed do not arrive later.
    await one.resume()
    expect(await one.board()).toHaveLength(1)
  })

  it('FR-PHA-021 a pause ends by itself', async () => {
    await one.pause(15)
    const earlier = sql`
      UPDATE pharmacy.pharmacy
      SET paused_at = now() - interval '16 minutes', paused_until = now() - interval '1 minute'
      WHERE id = ${one.id}`
    await bySystem(server, async () => server.database.current.execute(earlier))
    expect((await one.profile()).pause).toBeNull()
    await patient.ask(insulin)
    expect(await one.board()).toHaveLength(1)
  })

  it('FR-REQ-024 if all are paused, the request is refused and nothing is stored', async () => {
    for (const pharmacy of [one, two, three]) await pharmacy.pause(30)
    const attempt = await patient.send('/v1/requests', asking(insulin))
    const body = await attempt.text()
    expect(JSON.parse(body)).toMatchObject({ status: 409, code: 'no-pharmacy-available' })
    expect(body).not.toMatch(/pause/iu)
    expect(await patient.requests()).toEqual([])
    expect(await rows(sql`SELECT id FROM discovery.request`)).toEqual([])
  })

  it('a reset of the demo ends every pause', async () => {
    await one.pause(null)
    await reset()
    expect((await one.profile()).pause).toBeNull()
  })
})

describe('what happened, and when', () => {
  it('the patient sees the time of every step', async () => {
    const started = Date.now()
    const { id } = await reserved()
    const [request] = await patient.requests()
    expect(request?.offers.map(({ pharmacy }) => pharmacy.number)).toEqual([1, 2])
    expect(await patient.reservations()).toMatchObject([{ setAsideAt: null, collectedAt: null }])

    await one.setAside(id)
    const [ready] = await patient.reservations()
    await one.collect(id, ready?.pickupCode ?? '')
    const [collected] = await patient.reservations()
    const steps = [
      request?.askedAt,
      request?.offers[0]?.lines[0]?.answeredAt,
      request?.offers[1]?.lines[0]?.answeredAt,
      collected?.reservedAt,
      collected?.setAsideAt,
      collected?.collectedAt,
    ].map((at) => Date.parse(at ?? ''))
    expect(steps).toEqual(steps.toSorted((a, b) => a - b))
    expect(steps[0]).toBeGreaterThanOrEqual(started - 1000)
    expect(steps.at(-1)).toBeLessThanOrEqual(Date.now() + 1000)
  })

  it('INV-03 the pharmacy keeps what it handed over in its list, without the code', async () => {
    const { id } = await reserved()
    await one.setAside(id)
    const code = (await patient.reservations())[0]?.pickupCode ?? 'none'
    await one.collect(id, code)
    expect(await one.ended()).toMatchObject([{ id, state: 'collected' }])
    expect(await two.ended()).toEqual([])
    expect(await readsOf(one)).not.toContain(code)
  })
})

describe('an offer that is taken back', () => {
  it('FR-RSP-013 the patient keeps the times, and a first "no" stays without a name', async () => {
    await patient.ask(insulin)
    await one.answer('available')
    await patient.requests()
    await one.change('unavailable')
    await two.answer('unavailable')
    const [request] = await patient.requests()
    expect(request).toMatchObject({ progress: { answered: 2 }, offers: [] })
    const { name } = await one.profile()
    expect(request?.earlierOffers).toEqual([
      {
        pharmacy: { id: one.id, number: 1, name },
        lineId: request?.lines[0]?.id,
        answeredAt: expect.any(String),
        withdrawnAt: expect.any(String),
      },
    ])
    expect(JSON.stringify(request)).not.toContain(two.id)
  })
})

describe('details of a pharmacy', () => {
  it('FR-RSP-021 the patient sees address, hours and phone with an offer', async () => {
    const requestId = await patient.ask(insulin)
    await one.answer('available')
    const [request] = await patient.requests()
    const { id, number, name, address, openings, phone } = await one.profile()
    // Nothing else about the pharmacy, such as its licence.
    const details = { id, number, name, address, openings, phone }
    const lines = [
      {
        id: request?.lines[0]?.id,
        answeredAt: expect.any(String),
        answer: 'available',
        offered: { medicine: insulin, packs: 1 },
      },
    ]
    expect(request?.offers).toEqual([{ pharmacy: details, lines }])
    expect(details).toMatchObject({
      number: 1,
      openings: [{ from: null, until: null }],
    })
    for (const text of Object.values(details.address)) expect(text).not.toBe('')

    await patient.reserve(requestId, one)
    expect(await patient.reservations()).toMatchObject([{ pharmacy: details }])
  })

  it('no real pharmacy: nobody can dial the numbers', async () => {
    for (const pharmacy of [one, two, three]) {
      const { phone, address } = await pharmacy.profile()
      expect(phone).toMatch(/^\+964 000 000 000\d$/u)
      expect(address.en).toMatch(/Example|Test/u)
      // NFR-LOC-03: the same Western digits in every language.
      const numbers = Object.values(address).map((text) => text.match(/\p{Nd}+/gu))
      expect(numbers).toEqual([numbers[2], numbers[2], [expect.stringMatching(/^[0-9]+$/u)]])
    }
    const unknown = one.send(`/v1/pharmacies/${UNKNOWN}/pause`, { minutes: 15 })
    expect(await refusal(unknown)).toEqual({ status: 403, code: 'forbidden' })
  })
})

describe('privacy', () => {
  it('INV-03 no new answer gives a pharmacy the patient, the request ID or the code', async () => {
    const { requestId, id } = await reserved()
    await one.setAside(id)
    const [confirmed] = await patient.reservations()
    const code = confirmed?.pickupCode ?? 'missing'
    const seen: string[] = [await readsOf(one)]
    await patient.cancel(id)
    seen.push(await readsOf(one), await readsOf(two))
    const second = await patient.reserve(requestId, two)
    const actions = [
      await two.send(`${two.path}/reservations/${second}/decline`, { reason: 'other' }),
      await one.tryToChange('unavailable'),
      await one.tryToChange('available'),
      await one.send(`${one.path}/pause`, { minutes: 15 }),
      await one.send(`${one.path}/resume`),
    ]
    for (const action of actions) seen.push(await action.text())
    await patient.close(requestId)
    seen.push(await readsOf(one), await readsOf(two), await readsOf(three))

    const all = seen.join('\n')
    expect(all).toContain('"state":"cancelled"')
    expect(all).toContain('"state":"declined"')
    expect(all).toContain('"closed":true')
    for (const secret of [patient.id, requestId, code, 'patient', 'CANCELLED_BY']) {
      expect(all).not.toContain(secret)
    }
  })

  it('INV-11 no pharmacy learns what another one answered, holds or declined', async () => {
    const { id } = await reserved()
    await one.decline(id, 'out-of-stock')
    const seen = await readsOf(three)
    for (const hidden of [one.id, two.id, 'declined', 'available"', 'progress', 'offers']) {
      expect(seen).not.toContain(hidden)
    }
  })

  it('INV-11 a stranger sees no answer, no ended reservation and no holder', async () => {
    const { id } = await reserved()
    await one.decline(id, 'out-of-stock')
    const stranger = new Patient(server)
    expect(await stranger.requests()).toEqual([])
    expect(await stranger.ended()).toEqual([])
    // Nor who is on the platform at all, or anything that a pharmacy sees of itself.
    for (const path of ['/v1/pharmacies', `${one.path}/profile`, `${one.path}/broadcasts`]) {
      expect(await stranger.read(path)).toContain('"code":"forbidden"')
    }
  })

  it('INV-11 the patient sees details only of pharmacies that have it', async () => {
    await patient.ask(insulin)
    await one.answer('available')
    await two.answer('unavailable')
    const seen = await readsOfPatient(patient)
    expect(seen).toContain('+964 000 000 0001')
    expect(seen).not.toContain('+964 000 000 0002')
    await one.change('unavailable')
    expect(await readsOfPatient(patient)).not.toContain('+964')
  })

  it('FR-PHA-022 nothing tells a patient who is paused', async () => {
    await patient.ask(insulin)
    await one.answer('available')
    const before = await readsOfPatient(patient)
    await one.pause(60)
    expect(await readsOfPatient(patient)).toBe(before)
    expect(before).not.toMatch(/pause/iu)
  })
})

/** A stream that has already said hello. */
async function freshStream(topic: string) {
  const stream = await openStream(`${server.url}/v1/demo/streams?as=${topic}`)
  expect(await stream.next()).toBe('changed')
  return stream
}

describe('live updates', () => {
  it('FR-RSP-020 FR-NOT-010 every change reaches the right people and nobody else', async () => {
    /** Runs `step` on fresh streams. Whoever is not named must hear the reset first. */
    const heardBy = async (step: () => Promise<unknown>): Promise<string[]> => {
      const streams = await Promise.all([
        freshStream(`patient:${patient.id}`),
        freshStream('pharmacy:1'),
        freshStream('pharmacy:2'),
        freshStream('pharmacy:3'),
      ])
      await step()
      await server.database.current.execute(sql`SELECT pg_notify('dawa_live', 'reset *')`)
      const first = await Promise.all(streams.map(async ({ next }) => next()))
      for (const stream of streams) stream.close()
      return ['patient', 'one', 'two', 'three'].filter((_, index) => first[index] === 'changed')
    }

    let id = ''
    const requestId = await patient.ask(insulin)
    await one.answer('available')
    expect(await heardBy(async () => one.change('unavailable'))).toEqual(['patient', 'one'])
    await one.change('available')
    id = await patient.reserve(requestId, one)
    expect(await heardBy(async () => patient.cancel(id))).toEqual(['patient', 'one'])
    id = await patient.reserve(requestId, one)
    expect(await heardBy(async () => one.decline(id, 'other'))).toEqual(['patient', 'one'])
    expect(await heardBy(async () => patient.close(requestId))).toEqual([
      'patient',
      'one',
      'two',
      'three',
    ])
    expect(await heardBy(async () => one.pause(15))).toEqual(['one'])
    await patient.longAgo()
    expect(await heardBy(async () => patient.ask(insulin))).toEqual(['patient', 'two', 'three'])
    expect(await heardBy(async () => one.resume())).toEqual(['one'])
  })
})
