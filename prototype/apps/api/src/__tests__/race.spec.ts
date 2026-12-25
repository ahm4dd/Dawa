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
})
