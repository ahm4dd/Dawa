import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { WrongCodes } from '@/modules/reservation/index.js'

import { memberOf, Patient, refusal, sampleData } from './people.js'
import { bySystem, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

const CODE_UNKNOWN = { status: 404, code: 'code-unknown' }
const WRONG_STATE = { status: 409, code: 'wrong-state' }

let server: TestServer
let patient: Patient
let medicine: Medicine
let one: Pharmacy
let two: Pharmacy

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  const [first] = medicines
  if (!first) throw new Error('No samples')
  medicine = first
  ;[one, two] = pharmacies
})
beforeEach(() => server.app.get(WrongCodes).clear())
afterAll(async () => server.stop())

/** Two pharmacies have it. The first one has set it aside for the patient, who has the code. */
async function setAside(): Promise<{ requestId: string; id: string; code: string }> {
  patient = new Patient(server)
  const requestId = await patient.ask(medicine, 2)
  await one.answer('available')
  await two.answer('available')
  const id = await patient.reserve(requestId, one)
  await one.setAside(id)
  const [reservation] = await patient.reservations()
  return { requestId, id, code: reservation?.pickupCode ?? '' }
}

const stored = async (id: string): Promise<unknown> => {
  const { rows } = (await server.database.current.execute(sql`
    SELECT state, cancel_reason, refusal_reason, ended_by = ${memberOf(one)} AS by_member,
      (SELECT bool_or(holds_line) FROM reservation.reservation_line WHERE reservation_id = r.id) AS holds
    FROM reservation.reservation r WHERE id = ${id}`)) as { rows: unknown[] }
  return rows[0]
}

const change = async (id: string, set: SQL): Promise<string> => {
  try {
    await bySystem(server, async () =>
      server.database.current.execute(
        sql`UPDATE reservation.reservation SET ${set}, ended_at = now() WHERE id = ${id}`,
      ),
    )
  } catch (error) {
    return error instanceof Error ? `${error.message} ${String(error.cause)}` : ''
  }
  return 'accepted'
}

describe('FR-RES-020 the pharmacy cannot keep what it has set aside', () => {
  it.each(['out-of-stock', 'cannot-hold', 'other'] as const)(
    'because of %s: the patient learns it at once and can go elsewhere',
    async (reason) => {
      const { requestId, id, code } = await setAside()
      await one.callOff(id, reason)
      expect(await stored(id)).toEqual({
        state: 'CANCELLED_BY_PHARMACY',
        cancel_reason: reason.toUpperCase().replaceAll('-', '_'),
        refusal_reason: null,
        by_member: true,
        holds: false,
      })
      expect(await patient.ended()).toMatchObject([{ id, state: 'called-off' }])
      expect((await one.ended())[0]).toMatchObject({ id, state: 'called-off' })
      // It does not offer it any more, and the other one still does (FR-REQ-045).
      expect(await patient.requests()).toMatchObject([
        { id: requestId, offers: [{ pharmacy: { id: two.id } }], closed: false },
      ])
      expect(await refusal(one.send(`${one.path}/pickup-lookup`, { code }))).toEqual(CODE_UNKNOWN)
      await patient.reserve(requestId, two)
    },
  )

  it('SC-5 FR-REQ-045 also after the hour of the request, and then there are 20 minutes', async () => {
    const { requestId, id } = await setAside()
    const by = sql`make_interval(mins => 60)`
    await server.database.current.execute(sql`
      UPDATE discovery.request
      SET submitted_at = submitted_at - ${by}, expires_at = expires_at - ${by}
      WHERE id = ${requestId}`)
    await server.database.current.execute(sql`
      UPDATE discovery.broadcast SET answer_until = answer_until - ${by}
      WHERE request_id = ${requestId}`)
    await one.callOff(id, 'out-of-stock')
    expect(await patient.ended()).toMatchObject([{ id, state: 'called-off' }])
    const [request] = await patient.requests()
    expect(request).toMatchObject({ ended: false, offers: [{ pharmacy: { id: two.id } }] })
    const minutes = (Date.parse(request?.expiresAt ?? '') - Date.now()) / 60_000
    expect(Math.round(minutes)).toBe(20)
    await patient.reserve(requestId, two)
  })

  it('only after it was set aside, only its own, once, and with a known reason', async () => {
    patient = new Patient(server)
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    const id = await patient.reserve(requestId, one)
    const path = `reservations/${id}/call-off`
    const body = { reason: 'other' }
    expect(await refusal(one.send(`${one.path}/${path}`, body))).toEqual(WRONG_STATE)
    await one.setAside(id)
    expect(await refusal(two.send(`${two.path}/${path}`, body))).toEqual(WRONG_STATE)
    for (const bad of [{}, { reason: 'too expensive' }, { ...body, note: 'x' }]) {
      const attempt = one.send(`${one.path}/${path}`, bad)
      expect(await refusal(attempt)).toEqual({ status: 400, code: 'request-invalid' })
    }
    await one.callOff(id, 'other')
    expect(await refusal(one.send(`${one.path}/${path}`, body))).toEqual(WRONG_STATE)
  })
})

describe('at the counter', () => {
  it.each(['prescription', 'clinical', 'other'] as const)(
    'FR-RES-022 DR-17 the pharmacist does not hand it over: %s',
    async (reason) => {
      const { requestId, id, code } = await setAside()
      await one.refuse(id, code, reason)
      expect(await stored(id)).toEqual({
        state: 'NOT_DISPENSED',
        cancel_reason: null,
        refusal_reason: reason.toUpperCase(),
        by_member: true,
        holds: false,
      })
      const ended = await patient.ended()
      expect(ended).toMatchObject([{ id, state: 'refused' }])
      expect((await one.ended())[0]).toMatchObject({ id, state: 'refused' })
      // The kind of reason is said at the counter, and stands in no answer of the server.
      expect(JSON.stringify([ended, await one.ended()])).not.toContain(`"${reason}"`)
      // With a prescription, the patient can come back to the same pharmacy.
      await patient.reserve(requestId, one)
    },
  )

  it('FR-RES-023 the patient takes nothing', async () => {
    const { requestId, id, code } = await setAside()
    await one.leave(id, code)
    expect(await stored(id)).toMatchObject({ state: 'CANCELLED_BY_PATIENT', by_member: true })
    expect(await patient.ended()).toMatchObject([{ id, state: 'cancelled' }])
    expect((await one.ended())[0]).toMatchObject({ id, state: 'not-taken' })
    // It is not the same as a patient who cancels from home.
    const again = await patient.reserve(requestId, two)
    await patient.cancel(again)
    expect(await stored(again)).toMatchObject({ state: 'CANCELLED_BY_PATIENT', by_member: null })
    expect((await two.ended())[0]).toMatchObject({ id: again, state: 'cancelled' })
  })

  it.each([
    ['refuse', { reason: 'other' }],
    ['leave', {}],
  ] as const)('INV-15 %s needs the code, works once, and tells nothing', async (end, body) => {
    const { id, code } = await setAside()
    const path = `reservations/${id}/${end}`
    const wrong = code.startsWith('A') ? `B${code.slice(1)}` : `A${code.slice(1)}`
    for (const bad of [wrong, '', 'ABC']) {
      const attempt = one.send(`${one.path}/${path}`, { ...body, code: bad })
      expect(await refusal(attempt)).toEqual(CODE_UNKNOWN)
    }
    const right = { ...body, code }
    expect(await refusal(two.send(`${two.path}/${path}`, right))).toEqual(CODE_UNKNOWN)
    expect((await one.send(`${one.path}/${path}`, right)).status).toBe(200)
    expect(await refusal(one.send(`${one.path}/${path}`, right))).toEqual(CODE_UNKNOWN)
  })
})

describe('the database', () => {
  it('DR-17 BR-02 knows who ended it and why', async () => {
    const { id } = await setAside()
    const me = memberOf(one)
    const refused = sql`state = 'NOT_DISPENSED'`
    const broken = sql`state = 'CANCELLED_BY_PHARMACY'`
    const cases: [SQL, string][] = [
      [sql`${refused}, ended_by = ${me}`, 'reservation_refused_check'],
      [sql`${refused}, refusal_reason = 'OTHER'`, 'reservation_ended_by_check'],
      [sql`${refused}, refusal_reason = 'RUDE', ended_by = ${me}`, 'reservation_refusal_reason'],
      [sql`${broken}, cancel_reason = 'OTHER'`, 'reservation_ended_by_check'],
      [sql`${broken}, cancel_reason = 'PHARMACY_INACTIVE', ended_by = ${me}`, 'ended_by_check'],
      [sql`${refused}, refusal_reason = 'OTHER', ended_by = ${memberOf(two)}`, 'FR-PHA-036'],
    ]
    for (const [set, reason] of cases) expect(await change(id, set)).toContain(reason)
    expect(await change(id, sql`${refused}, refusal_reason = 'OTHER', ended_by = ${me}`)).toBe(
      'accepted',
    )
  })
})

/** Another one than this, but it looks like a code. */
const notThis = (code: string): string => (code.startsWith('A') ? 'B' : 'A') + code.slice(1)
const lookUp = async (pharmacy: Pharmacy, code: string): Promise<Response> =>
  pharmacy.send(`${pharmacy.path}/pickup-lookup`, { code })

describe('FR-RES-021 P-27 nobody can try codes until one fits', () => {
  const TOO_MANY = { status: 429, code: 'too-many-tries' }
  it('after five wrong ones the right one has to wait too, and it says how long', async () => {
    const { id, code } = await setAside()
    const wrong = notThis(code)
    const at = Date.now()
    expect(await refusal(lookUp(one, wrong))).toEqual(CODE_UNKNOWN)
    for (const [end, body] of [
      ['collect', {}],
      ['refuse', { reason: 'other' }],
      ['leave', {}],
    ] as const) {
      const attempt = one.send(`${one.path}/reservations/${id}/${end}`, { ...body, code: wrong })
      expect(await refusal(attempt)).toEqual(CODE_UNKNOWN)
    }
    // What can never be a code, and the right one, are no wrong ones.
    expect(await refusal(lookUp(one, 'ABC'))).toEqual(CODE_UNKNOWN)
    expect((await lookUp(one, code)).status).toBe(200)
    expect(await refusal(lookUp(one, wrong))).toEqual(CODE_UNKNOWN)

    const refused = await lookUp(one, code)
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(14 * 60)
    const { until, ...rest } = (await refused.json()) as { until: string }
    expect(rest).toMatchObject(TOO_MANY)
    expect(Math.abs(Date.parse(until) - at - 15 * 60_000)).toBeLessThan(20_000)
    const collect = one.send(`${one.path}/reservations/${id}/collect`, { code })
    expect(await refusal(collect)).toEqual(TOO_MANY)
    // Somebody else at another counter goes on.
    expect(await refusal(lookUp(two, wrong))).toEqual(CODE_UNKNOWN)
  })

  it('also when many come at the same moment', async () => {
    const wrong = ['AAAAAA', 'BBBBBB', 'CCCCCC', 'DDDDDD', 'EEEEEE', 'FFFFFF', 'GGGGGG', 'HHHHHH']
    const refusals = await Promise.all(wrong.map(async (code) => refusal(lookUp(one, code))))
    expect(refusals.filter(({ code }) => code === 'code-unknown')).toHaveLength(5)
    expect(refusals.filter(({ code }) => code === 'too-many-tries')).toHaveLength(3)
  })
})
