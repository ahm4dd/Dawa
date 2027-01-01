import { randomUUID } from 'node:crypto'

import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { Repeats } from '@/app/commands/repeats.js'
import { SubmitRequestHandler } from '@/modules/discovery/application/commands/submit-request.handler.js'

import { asking, Patient, refusal, sampleData } from './people.js'
import { routesOf } from './routes.js'
import { resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

let server: TestServer
let medicine: Medicine
let one: Pharmacy
let patient: Patient

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  medicine = medicines[0] as Medicine
  ;[one] = pharmacies
})
beforeEach(async () => {
  await resetDemo(server.url)
  patient = new Patient(server)
})
afterAll(async () => server.stop())

const count = async (query: ReturnType<typeof sql>): Promise<number> =>
  ((await server.database.current.execute(query)) as unknown as { rows: { n: number }[] }).rows[0]
    ?.n ?? Number.NaN
const audits = async () => count(sql`SELECT count(*)::int AS n FROM audit.record`)
const keys = async () => count(sql`SELECT count(*)::int AS n FROM kernel.command`)

const twice = async (caller: Patient | Pharmacy, path: string, body: object = {}) => {
  const key = randomUUID()
  const [first, second] = [await caller.send(path, body, key), await caller.send(path, body, key)]
  expect([first.status, second.status]).toEqual([200, 200])
}

/** Everything that changes something, in an order in which each can happen. */
type Step = [
  name: string,
  who: 'patient' | 'pharmacy',
  path: () => string,
  body: () => object | Promise<object>,
]
const ids = { request: '', reservation: '', code: '' }
const board = async () => (await one.board())[0]?.id ?? ''
let broadcast = ''
const STEPS: Step[] = [
  ['ask', 'patient', () => '/v1/requests', () => asking(medicine)],
  [
    'answer',
    'pharmacy',
    () => `${one.path}/broadcasts/${broadcast}/responses`,
    async () => one.answerBody('unavailable'),
  ],
  [
    'change',
    'pharmacy',
    () => `${one.path}/broadcasts/${broadcast}/responses/change`,
    async () => one.changeBody('available'),
  ],
  [
    'reserve',
    'patient',
    () => '/v1/reservations',
    async () => patient.reserveBody(ids.request, one),
  ],
  [
    'set aside',
    'pharmacy',
    () => `${one.path}/reservations/${ids.reservation}/confirm`,
    () => ({}),
  ],
  [
    'collect',
    'pharmacy',
    () => `${one.path}/reservations/${ids.reservation}/collect`,
    () => ({ code: ids.code }),
  ],
  ['pause', 'pharmacy', () => `${one.path}/pause`, () => ({ minutes: 15 })],
  ['resume', 'pharmacy', () => `${one.path}/resume`, () => ({})],
]
const learn = async (): Promise<void> => {
  ids.request = (await patient.requests())[0]?.id ?? ''
  broadcast = await board()
  const [reservation] = await patient.reservations()
  ids.reservation = reservation?.id ?? ''
  ids.code = reservation?.pickupCode ?? ''
}

describe('NFR-REL-03 a command that arrives twice', () => {
  it.each(['one after the other', 'at the same moment'])('is done once: %s', async (when) => {
    for (const [name, who, path, bodyOf] of STEPS) {
      const body = await bodyOf()
      const key = randomUUID()
      const caller = who === 'patient' ? patient : one
      const send = async () => {
        const response = await caller.send(path(), body, key)
        return { status: response.status, answer: await response.json() }
      }
      const before = await audits()
      const [first, second] =
        when === 'at the same moment'
          ? await Promise.all([send(), send()])
          : [await send(), await send()]
      expect([name, first.status < 300, second]).toEqual([name, true, first])
      const after = await audits()
      expect(await caller.send(path(), body, key)).toMatchObject({ status: first.status })
      expect([name, await audits()]).toEqual([name, after])
      expect(await patient.requests()).toHaveLength(1)
      expect(after).toBeGreaterThanOrEqual(before)
      await learn()
    }
  })

  it('also when it ends something', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await twice(patient, `/v1/reservations/${await patient.reserve(requestId, one)}/cancel`)
    const again = await patient.reserve(requestId, one)
    await twice(one, `${one.path}/reservations/${again}/decline`, { reason: 'other' })
    await twice(patient, `/v1/requests/${requestId}/close`)
    expect(await patient.ended()).toHaveLength(2)
  })

  it('means the same command, of the same person', async () => {
    const key = randomUUID()
    const body = asking(medicine)
    await patient.send('/v1/requests', body, key)
    expect(await refusal(patient.send('/v1/requests', asking(medicine, 2), key))).toEqual({
      status: 422,
      code: 'key-used',
    })
    // Nobody can find out what somebody else did, not even with their key.
    const other = new Patient(server)
    expect((await other.send('/v1/requests', body, key)).status).toBe(201)
    expect(await other.requests()).toHaveLength(1)
    expect((await other.requests())[0]?.id).not.toBe((await patient.requests())[0]?.id)
  })

  it('can be sent again if it was refused', async () => {
    const requestId = await patient.ask(medicine)
    const key = randomUUID()
    const before = await keys()
    const body = await patient.reserveBody(requestId, one)
    const reserve = async () => patient.send('/v1/reservations', body, key)
    expect(await refusal(reserve())).toEqual({ status: 409, code: 'not-offered' })
    expect(await keys()).toBe(before)
    await one.answer('available')
    await patient.requests()
    expect((await reserve()).status).toBe(201)
  })

  it('needs a key', async () => {
    const body = asking(medicine)
    for (const key of ['', 'again']) {
      expect(await refusal(patient.send('/v1/requests', body, key))).toEqual({
        status: 400,
        code: 'request-invalid',
      })
    }
  })

  it('is done once also if the database has to begin again', async () => {
    const submit = server.app.get(SubmitRequestHandler, { strict: false })
    const written = async (): Promise<number[]> => {
      const before = [await audits(), await keys()]
      const requestId = await new Patient(server).ask(medicine)
      expect(requestId).toBeTruthy()
      return [(await audits()) - (before[0] ?? 0), (await keys()) - (before[1] ?? 0)]
    }
    const usual = await written()
    let tries = 0
    const real = submit.execute.bind(submit)
    const spy = vi.spyOn(submit, 'execute').mockImplementation(async (...asked) => {
      const id = await real(...asked)
      tries += 1
      // As if two people had waited for each other, after everything was written.
      if (tries === 1) throw Object.assign(new Error('Deadlock'), { code: '40P01' })
      return id
    })
    const again = await written()
    spy.mockRestore()
    expect(tries).toBe(2)
    expect(again).toEqual(usual)
    expect(again[1]).toBe(1)
  })

  it('is forgotten after a day', async () => {
    await patient.ask(medicine)
    const before = await keys()
    await server.app.get(Repeats).forget()
    expect(await keys()).toBe(before)
    await server.database.current.execute(
      sql`UPDATE kernel.command SET created_at = now() - interval '25 hours'`,
    )
    await server.app.get(Repeats).forget()
    expect(await keys()).toBe(0)
  })
})

it('SAD 10.5 every route that changes something is safe, or has a reason not to be', () => {
  const others = routesOf(server)
    .filter(({ method, isOnce }) => method !== 'GET' && !isOnce)
    .map(({ name }) => name.replace('POST /v1/', ''))
  const reasons = {
    'reads only': [
      'pharmacies/:pharmacyId/broadcasts/search',
      'pharmacies/:pharmacyId/pickup-lookup',
    ],
    'only in the demo': ['demo/reset'],
    // The answer is a code, a cookie or a question for one passkey. None may be stored.
    'secret answer': [
      'administrators/:accountId/new-device',
      'invitations',
      'join',
      'join/look-up',
      'join/options',
      'account/passkeys',
      'account/passkeys/options',
      'pharmacies/:pharmacyId/staff/:accountId/new-device',
      'pharmacies/:pharmacyId/staff/invitations',
      'session',
      'session/confirm',
      'session/confirm/options',
      'session/options',
    ],
    // The second time nothing is left to do. Part of signing in, which both authors read.
    // A phone sends it by itself, without an account. The second one changes nothing.
    'used once by its receipt': ['alerts/receipts'],
    'harmless twice': [
      'invitations/:invitationId/withdraw',
      'account/passkeys/:passkeyId/remove',
      'account/places/:placeId/end',
      'pharmacies/:pharmacyId/staff/:accountId/remove',
      'pharmacies/:pharmacyId/staff/:accountId/role',
      'pharmacies/:pharmacyId/staff/invitations/:invitationId/withdraw',
      'session/end',
      'session/end-everywhere',
    ],
  }
  expect(others.toSorted()).toEqual(Object.values(reasons).flat().toSorted())
})
