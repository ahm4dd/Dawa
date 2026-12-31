import { setTimeout } from 'node:timers/promises'

import { Logger } from '@nestjs/common'
import { sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { DecideOnPharmacyHandler } from '@/modules/pharmacy/index.js'
import { WrongCodes } from '@/modules/reservation/index.js'

import { Patient, refusal, sampleData } from './people.js'
import { startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { AskedDecision } from '@/modules/pharmacy/index.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

let server: TestServer
let medicine: Medicine
let one: Pharmacy
let two: Pharmacy
let decision: DecideOnPharmacyHandler
/** The database reports here when a transaction had to run again. */
const warned = vi.spyOn(Logger.prototype, 'warn')

beforeAll(async () => {
  server = await startServer()
  // These tests are about the database. One person collects here more often than FR-RES-021 allows.
  vi.spyOn(server.app.get(WrongCodes), 'take').mockReturnValue(undefined)
  const sample = await sampleData(server)
  medicine = sample.medicines[0] as Medicine
  ;[one, two] = sample.pharmacies
  decision = server.app.get(DecideOnPharmacyHandler)
})
afterEach(async () => {
  for (const { number } of [one, two]) {
    await decide(number, { to: 'renew', licence: { expiresOn: '2099-12-31' } })
    await decide(number, { to: 'reinstate' })
  }
})
afterAll(async () => server.stop())

const decide = async (number: number, asked: AskedDecision) =>
  decision.execute('Demo administrator', number, asked, { store: true })

const rowsOf = async (statement: SQL): Promise<Record<string, unknown>[]> =>
  ((await server.database.current.execute(statement)) as unknown as { rows: never[] }).rows

/** Four things that people do, each in the state in which it is possible. */
async function prepare(kind: 'reserve' | 'confirm' | 'collect' | 'cancel') {
  const patient = new Patient(server)
  const requestId = await patient.ask(medicine)
  await one.answer('available')
  if (kind === 'reserve') {
    const body = await patient.reserveBody(requestId, one)
    return async () => patient.send('/v1/reservations', body)
  }
  const id = await patient.reserve(requestId, one)
  if (kind === 'cancel') return async () => patient.send(`/v1/reservations/${id}/cancel`)
  const path = `${one.path}/reservations/${id}`
  if (kind === 'confirm') return async () => one.send(`${path}/confirm`)
  await one.setAside(id)
  const [reservation] = await patient.reservations()
  return async () => one.send(`${path}/collect`, { code: reservation?.pickupCode })
}

/** Nobody may wait at a pharmacy that has left, and no request may wait for nothing. */
async function expectNothingLeftBehind(): Promise<void> {
  // QS-23: trying again would hide a wrong lock order.
  expect(warned.mock.calls.flat()).not.toContainEqual(expect.stringContaining('40P01'))
  expect(
    await rowsOf(sql`
      SELECT r.id FROM reservation.reservation r
      JOIN pharmacy.pharmacy p ON p.id = r.pharmacy_id
      WHERE r.state IN ('PENDING_CONFIRMATION', 'CONFIRMED') AND p.state <> 'VERIFIED'`),
  ).toEqual([])
  expect(
    await rowsOf(sql`
      SELECT q.id FROM discovery.request q
      WHERE q.state = 'SATISFIED' AND NOT EXISTS (
        SELECT 1 FROM reservation.reservation r
        WHERE r.request_id = q.id
          AND r.state IN ('PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED'))`),
  ).toEqual([])
}

const EXPECTED = new Set(['not-offered', 'pharmacy-not-active', 'wrong-state', 'code-unknown'])

// On PostgreSQL all of this really happens at the same time. The embedded database has one
// connection, so there it only shows that the order does not matter.
describe('INV-21 NFR-REL-05 a pharmacy leaves while everybody is busy', () => {
  it.each([0, 5, 20, 60])(
    'of 48 actions none ends in an error, suspension after %i ms',
    async (delay) => {
      const actions = []
      for (let index = 0; index < 12; index += 1) {
        for (const kind of ['reserve', 'confirm', 'collect', 'cancel'] as const) {
          actions.push(await prepare(kind))
        }
      }
      const [outcome, ...responses] = await Promise.all([
        setTimeout(delay).then(async () => decide(one.number, { to: 'suspend', reason: 'OTHER' })),
        ...actions.map(async (send) => send()),
      ])
      expect(outcome).toMatchObject({ changed: true, pharmacy: { state: 'SUSPENDED' } })
      const refusals = await Promise.all(responses.filter(({ ok }) => !ok).map(refusal))
      for (const { code } of refusals) expect(EXPECTED).toContain(code)
      await expectNothingLeftBehind()
    },
    30_000,
  )

  it('two pharmacies leave while one of them answers the requests of the other', async () => {
    const asked = []
    for (let index = 0; index < 8; index += 1) {
      const patient = new Patient(server)
      const requestId = await patient.ask(medicine)
      await two.answer('available')
      await patient.reserve(requestId, two)
      const [newest] = await one.board()
      asked.push(newest?.id)
    }
    const body = await Promise.all(asked.map(async (id) => one.answerBody('available', id)))
    const suspend = { to: 'suspend', reason: 'OTHER' } as const
    const [, , ...responses] = await Promise.all([
      decide(one.number, suspend),
      decide(two.number, suspend),
      ...asked.map(async (id, index) =>
        one.send(`${one.path}/broadcasts/${id}/responses`, body[index]),
      ),
    ])
    const refusals = await Promise.all(responses.filter(({ ok }) => !ok).map(refusal))
    for (const { code } of refusals) expect(EXPECTED).toContain(code)
    await expectNothingLeftBehind()
  })
})
