import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { Patient, refusal, sampleData } from './people.js'
import { openStream, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

let server: TestServer
let insulin: Medicine
let one: Pharmacy
let two: Pharmacy
let three: Pharmacy
let patient: Patient

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  insulin = medicines[0] as Medicine
  ;[one, two, three] = pharmacies
})
beforeEach(async () => {
  await resetDemo(server.url)
  patient = new Patient(server)
})
afterAll(async () => server.stop())

async function hears(...streams: { next: () => Promise<string> }[]): Promise<void> {
  const heard = await Promise.all(streams.map(async ({ next }) => next()))
  expect(heard).toEqual(streams.map(() => 'changed'))
}

/** Brings a reservation at pharmacy one to "confirmed" and returns its code. */
async function confirmedReservation(): Promise<{ id: string; code: string }> {
  const requestId = await patient.ask(insulin, 2)
  await one.answer('available')
  const id = await patient.reserve(requestId, one)
  await one.setAside(id)
  const [reservation] = await patient.reservations()
  return { id, code: reservation?.pickupCode ?? '' }
}

describe('the whole flow', () => {
  it('goes from asking to collecting', async () => {
    const requestId = await patient.ask(insulin, 2)
    expect(await patient.requests()).toMatchObject([
      {
        id: requestId,
        lines: [{ medicine: insulin, packs: 2 }],
        progress: { asked: 3, answered: 0 },
        offers: [],
      },
    ])
    expect(await one.board()).toMatchObject([
      { lines: [{ medicine: insulin, packs: 2, answer: null }] },
    ])

    await one.answer('available')
    await two.answer('unavailable')
    expect(await patient.requests()).toMatchObject([
      { progress: { asked: 3, answered: 2 }, offers: [{ pharmacy: { id: one.id, number: 1 } }] },
    ])

    const id = await patient.reserve(requestId, one)
    expect(await patient.reservations()).toMatchObject([
      { requestId, state: 'pending', pickupCode: null },
    ])
    expect(await one.reservations()).toMatchObject([
      { id, medicines: [{ packs: 2 }], state: 'pending' },
    ])

    await one.setAside(id)
    const [confirmed] = await patient.reservations()
    expect(confirmed).toMatchObject({ state: 'confirmed' })
    const code = confirmed?.pickupCode ?? ''
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/u)

    expect(await one.lookUp(code.toLowerCase())).toMatchObject({
      reservationId: id,
      medicines: [{ medicine: insulin, packs: 2 }],
    })
    await one.collect(id, code)
    expect(await patient.reservations()).toMatchObject([{ state: 'collected', pickupCode: null }])
    expect(await one.reservations()).toEqual([])
  })

  it('FR-RSP-020 FR-NOT-010 tells the right people live at every step', async () => {
    const [forPatient, forOne, forTwo] = await Promise.all([
      openStream(`${server.url}/v1/demo/streams?as=patient:${patient.id}`),
      openStream(`${server.url}/v1/demo/streams?as=pharmacy:1`),
      openStream(`${server.url}/v1/demo/streams?as=pharmacy:2`),
    ])
    await hears(forPatient, forOne, forTwo)

    const requestId = await patient.ask(insulin)
    await hears(forPatient, forOne, forTwo)
    await one.answer('available')
    await hears(forPatient, forOne)
    const id = await patient.reserve(requestId, one)
    await hears(forPatient, forOne)
    await one.setAside(id)
    await hears(forPatient, forOne)

    // FR-REQ-043: the next thing pharmacy two hears is the reset, not the reservation.
    await fetch(`${server.url}/v1/demo/reset`, { method: 'POST' })
    expect(await forTwo.next()).toBe('reset')
    for (const stream of [forPatient, forOne, forTwo]) stream.close()
  })
})

describe('privacy', () => {
  it('INV-03 never sends a pharmacy the patient, the request ID or the code', async () => {
    const { code } = await confirmedReservation()
    const [request] = await patient.requests()
    const bodies = await Promise.all(
      ['broadcasts', 'reservations'].map(async (path) => one.read(`${one.path}/${path}`)),
    )
    const lookedUp = await (await one.send(`${one.path}/pickup-lookup`, { code })).text()
    const seen = [...bodies, lookedUp].join('\n')
    expect(seen).toContain(insulin.id)
    for (const secret of [patient.id, request?.id ?? 'missing', 'patient']) {
      expect(seen).not.toContain(secret)
    }
    expect(bodies.join('\n')).not.toContain(code)
  })

  it('FR-REQ-043 hides from other pharmacies that a request was reserved', async () => {
    const requestId = await patient.ask(insulin)
    await one.answer('available')
    const before = await two.board()
    await patient.reserve(requestId, one)
    expect(await two.board()).toEqual(before)
    await two.answer('available')
    expect(await two.board()).toMatchObject([{ lines: [{ answer: 'available' }] }])
  })

  it('INV-11 shows answers only to the patient who asked', async () => {
    const requestId = await patient.ask(insulin)
    await one.answer('available')
    const stranger = new Patient(server)
    expect(await stranger.requests()).toEqual([])
    expect(await stranger.reservations()).toEqual([])
    const attempt = stranger.tryToReserve(requestId, one)
    expect(await refusal(attempt)).toEqual({ status: 404, code: 'not-found' })
  })
})

describe('refusals', () => {
  it('INV-04 a second reservation for the same request is refused', async () => {
    const requestId = await patient.ask(insulin)
    await one.answer('available')
    await two.answer('available')
    await patient.reserve(requestId, one)
    const second = patient.tryToReserve(requestId, two)
    expect(await refusal(second)).toEqual({ status: 409, code: 'already-reserved' })
  })

  it('INV-05 a second answer from the same pharmacy is refused', async () => {
    await patient.ask(insulin)
    await one.answer('available')
    expect(await refusal(one.tryToAnswer('unavailable'))).toEqual({
      status: 409,
      code: 'already-answered',
    })
  })

  it('INV-27 a pharmacy that has not offered the medicine cannot be reserved', async () => {
    const requestId = await patient.ask(insulin)
    await two.answer('unavailable')
    for (const pharmacy of [two, three]) {
      const attempt = patient.tryToReserve(requestId, pharmacy)
      expect(await refusal(attempt)).toEqual({ status: 409, code: 'not-offered' })
    }
    expect(await patient.requests()).toMatchObject([{ id: requestId }])
  })

  it('INV-15 a code works once, only when confirmed, and only at its own pharmacy', async () => {
    const { id, code } = await confirmedReservation()
    const unknown = { status: 404, code: 'code-unknown' }
    expect(await refusal(two.send(`${two.path}/pickup-lookup`, { code }))).toEqual(unknown)
    expect(await refusal(two.send(`${two.path}/reservations/${id}/collect`, { code }))).toEqual(
      unknown,
    )
    expect(
      await refusal(one.send(`${one.path}/reservations/${id}/collect`, { code: 'AAAAAA' })),
    ).toEqual(unknown)

    await one.collect(id, code)
    expect(await refusal(one.send(`${one.path}/pickup-lookup`, { code }))).toEqual(unknown)
    expect(await refusal(one.send(`${one.path}/reservations/${id}/collect`, { code }))).toEqual(
      unknown,
    )
  })

  it('INV-08 a reservation can be set aside once, and only by its own pharmacy', async () => {
    const requestId = await patient.ask(insulin)
    await one.answer('available')
    const id = await patient.reserve(requestId, one)
    const wrong = { status: 409, code: 'wrong-state' }
    expect(await refusal(two.send(`${two.path}/reservations/${id}/confirm`))).toEqual(wrong)
    await one.setAside(id)
    expect(await refusal(one.send(`${one.path}/reservations/${id}/confirm`))).toEqual(wrong)
  })

  it.each([
    ['FR-REQ-004 free text', { lines: [{ medicineId: 'aspirin', packs: 1 }] }],
    [
      'INV-23 no packs',
      { lines: [{ medicineId: '00000000-0000-4000-8000-000000000000', packs: 0 }] },
    ],
    [
      'P-23 too many packs',
      { lines: [{ medicineId: '00000000-0000-4000-8000-000000000000', packs: 51 }] },
    ],
    [
      'half a pack',
      { lines: [{ medicineId: '00000000-0000-4000-8000-000000000000', packs: 1.5 }] },
    ],
    [
      'unknown fields',
      { lines: [{ medicineId: '00000000-0000-4000-8000-000000000000', packs: 1, name: 'x' }] },
    ],
  ])('%s is refused', async (_name, body) => {
    expect(await refusal(patient.send('/v1/requests', body))).toEqual({
      status: 400,
      code: 'request-invalid',
    })
  })

  it('needs a patient, a known medicine and valid JSON', async () => {
    const nobody = await fetch(`${server.url}/v1/requests`)
    expect(await refusal(nobody)).toEqual({ status: 401, code: 'signed-out' })
    const unknown = { lines: [{ medicineId: '00000000-0000-4000-8000-000000000000', packs: 1 }] }
    expect(await refusal(patient.send('/v1/requests', unknown))).toEqual({
      status: 404,
      code: 'not-found',
    })
    const broken = await fetch(`${server.url}/v1/demo/reset`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    })
    expect(await refusal(broken)).toEqual({ status: 400, code: 'request-invalid' })
  })
})
