import { setTimeout } from 'node:timers/promises'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { Patient, refusal, sampleData } from './people.js'
import { startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

let server: TestServer
let medicine: Medicine
let pharmacies: Pharmacy[]
let pharmacy: Pharmacy

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  medicine = sample.medicines[0] as Medicine
  ;({ pharmacies } = sample)
  ;[pharmacy] = sample.pharmacies
})
afterAll(async () => server.stop())

/** Sends the same kind of call many times at once and counts the results. */
async function atOnce(times: number, send: (index: number) => Promise<Response>) {
  const responses = await Promise.all(
    Array.from({ length: times }, async (_, index) => send(index)),
  )
  const refusals = await Promise.all(responses.filter(({ ok }) => !ok).map(refusal))
  return { accepted: times - refusals.length, reasons: new Set(refusals.map(({ code }) => code)) }
}

/** Each side starts first in half of the rounds, a little earlier every time. */
const rounds = Array.from({ length: 10 }, (_, index) => index + 1)

/** A pending reservation at the first pharmacy. */
async function reserved() {
  const patient = new Patient(server)
  const requestId = await patient.ask(medicine)
  await pharmacy.answer('available')
  return { patient, requestId, id: await patient.reserve(requestId, pharmacy) }
}

/**
 * Sends two calls at almost the same moment. One of them often does less work, so the other
 * one gets a head start of 0 to 5 ms, or it would never win. Returns the winner and why the
 * other one lost.
 */
async function oneWinner(
  round: number,
  calls: Record<string, () => Promise<Response>>,
): Promise<[winner: string, reason: string]> {
  const entries = Object.entries(calls)
  const inTurn = round % 2 ? entries.toReversed() : entries
  const results = await Promise.all(
    inTurn.map(async ([name, send], place) => {
      await setTimeout(place * Math.floor(round / 2))
      return { name, response: await send() }
    }),
  )
  const [winner, second] = results.filter(({ response }) => response.ok)
  const loser = results.find(({ response }) => !response.ok)
  if (!winner || !loser || second) throw new Error('Expected exactly one winner')
  return [winner.name, (await refusal(loser.response)).code]
}

// The embedded database has one connection, so there these calls wait in line.
// PostgreSQL in CI runs them on ten connections at the same time.
describe('at the same moment', () => {
  it('INV-04 NFR-REL-05 of 50 simultaneous reservations exactly one succeeds', async () => {
    const patient = new Patient(server)
    const requestId = await patient.ask(medicine)
    for (const every of pharmacies) await every.answer('available')

    const result = await atOnce(50, async (index) =>
      patient.send('/v1/reservations', {
        requestId,
        pharmacyId: pharmacies[index % pharmacies.length]?.id,
      }),
    )
    expect(result).toEqual({ accepted: 1, reasons: new Set(['already-reserved']) })
    expect(await patient.reservations()).toHaveLength(1)
  })

  it('INV-05 of 20 simultaneous answers from one pharmacy exactly one counts', async () => {
    const patient = new Patient(server)
    await patient.ask(medicine)
    const [entry] = await pharmacy.board()
    const result = await atOnce(20, async (index) =>
      pharmacy.send(`${pharmacy.path}/broadcasts/${entry?.id}/responses`, {
        answer: index % 2 ? 'available' : 'unavailable',
      }),
    )
    expect(result).toEqual({ accepted: 1, reasons: new Set(['already-answered']) })
  })

  it('INV-15 of 20 simultaneous collections exactly one succeeds', async () => {
    const patient = new Patient(server)
    const requestId = await patient.ask(medicine)
    await pharmacy.answer('available')
    const id = await patient.reserve(requestId, pharmacy)
    await pharmacy.setAside(id)
    const [reservation] = await patient.reservations()
    const result = await atOnce(20, async () =>
      pharmacy.send(`${pharmacy.path}/reservations/${id}/collect`, {
        code: reservation?.pickupCode,
      }),
    )
    expect(result).toEqual({ accepted: 1, reasons: new Set(['code-unknown']) })
  })

  it.each(rounds)(
    'INV-08 FR-RES-017 either the patient cancels or the pharmacy hands over, round %i',
    async (round) => {
      const { patient, requestId, id } = await reserved()
      await pharmacy.setAside(id)
      const [reservation] = await patient.reservations()
      const [winner, reason] = await oneWinner(round, {
        cancel: async () => patient.send(`/v1/reservations/${id}/cancel`),
        collect: async () =>
          pharmacy.send(`${pharmacy.path}/reservations/${id}/collect`, {
            code: reservation?.pickupCode,
          }),
      })
      const cancelled = winner === 'cancel'
      expect(reason).toBe(cancelled ? 'code-unknown' : 'wrong-state')
      expect(await patient.reservations()).toMatchObject(cancelled ? [] : [{ state: 'collected' }])
      expect(await patient.ended()).toHaveLength(cancelled ? 1 : 0)
      // The medicine is free again, or gone for good (INV-04).
      const again = await patient.send('/v1/reservations', { requestId, pharmacyId: pharmacy.id })
      expect(again.status).toBe(cancelled ? 201 : 409)
    },
  )

  it.each(rounds)(
    'INV-08 FR-RES-007 either the pharmacy declines or the patient cancels, round %i',
    async (round) => {
      const { patient, requestId, id } = await reserved()
      const [winner, reason] = await oneWinner(round, {
        cancel: async () => patient.send(`/v1/reservations/${id}/cancel`),
        decline: async () =>
          pharmacy.send(`${pharmacy.path}/reservations/${id}/decline`, { reason: 'other' }),
      })
      expect(reason).toBe('wrong-state')
      const declined = winner === 'decline'
      expect(await patient.ended()).toMatchObject([
        { requestId, state: declined ? 'declined' : 'cancelled' },
      ])
      expect((await patient.requests())[0]?.offers).toHaveLength(declined ? 0 : 1)
    },
  )

  it.each(rounds)(
    'INV-08 FR-RES-007 either the pharmacy sets it aside or declines it, round %i',
    async (round) => {
      const { patient, id } = await reserved()
      const [winner, reason] = await oneWinner(round, {
        confirm: async () => pharmacy.send(`${pharmacy.path}/reservations/${id}/confirm`),
        decline: async () =>
          pharmacy.send(`${pharmacy.path}/reservations/${id}/decline`, { reason: 'other' }),
      })
      expect(reason).toBe('wrong-state')
      expect(await patient.reservations()).toHaveLength(winner === 'confirm' ? 1 : 0)
    },
  )

  it.each(rounds)(
    'INV-07 INV-27 either the answer changes or the patient reserves, round %i',
    async (round) => {
      const patient = new Patient(server)
      const requestId = await patient.ask(medicine)
      await pharmacy.answer('available')
      const changePath = await pharmacy.changePath()
      const [winner, reason] = await oneWinner(round, {
        change: async () => pharmacy.send(changePath, { answer: 'unavailable' }),
        reserve: async () =>
          patient.send('/v1/reservations', { requestId, pharmacyId: pharmacy.id }),
      })
      expect(reason).toBe(winner === 'change' ? 'not-offered' : 'wrong-state')
      expect(await patient.reservations()).toHaveLength(winner === 'change' ? 0 : 1)
      expect((await patient.requests())[0]?.offers).toHaveLength(winner === 'change' ? 0 : 1)
    },
  )

  it.each(rounds)(
    'FR-REQ-040 either the request closes or the patient reserves, round %i',
    async (round) => {
      const patient = new Patient(server)
      const requestId = await patient.ask(medicine)
      await pharmacy.answer('available')
      const [winner, reason] = await oneWinner(round, {
        close: async () => patient.send(`/v1/requests/${requestId}/close`),
        reserve: async () =>
          patient.send('/v1/reservations', { requestId, pharmacyId: pharmacy.id }),
      })
      expect(reason).toBe(winner === 'close' ? 'wrong-state' : 'already-reserved')
      expect(await patient.requests()).toMatchObject([{ closed: winner === 'close' }])
    },
  )

  it('INV-05 of many simultaneous changes one current answer remains', async () => {
    const patient = new Patient(server)
    await patient.ask(medicine)
    await pharmacy.answer('available')
    const path = await pharmacy.changePath()
    const result = await atOnce(20, async (index) =>
      pharmacy.send(path, { answer: index % 2 ? 'available' : 'unavailable' }),
    )
    expect(result).toEqual({ accepted: 20, reasons: new Set() })
    expect(await patient.requests()).toMatchObject([{ progress: { answered: 1 } }])
  })
})
