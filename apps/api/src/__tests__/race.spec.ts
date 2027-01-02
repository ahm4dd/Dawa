import { randomUUID } from 'node:crypto'
import { setTimeout } from 'node:timers/promises'

import { recalls } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { WrongCodes } from '@/modules/reservation/index.js'

import { asAdministrator, Patient, refusal, sampleData } from './people.js'
import { bySystem, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

let server: TestServer
let medicines: Medicine[]
let medicine: Medicine
let pharmacies: Pharmacy[]
let pharmacy: Pharmacy

beforeAll(async () => {
  server = await startServer()
  // These tests are about the database. One person collects here more often than FR-RES-021 allows.
  vi.spyOn(server.app.get(WrongCodes), 'take').mockReturnValue(undefined)
  const sample = await sampleData(server)
  medicine = sample.medicines[0] as Medicine
  ;({ medicines, pharmacies } = sample)
  ;[pharmacy] = sample.pharmacies
})
afterAll(async () => server.stop())

const run = async (query: SQL): Promise<unknown[]> =>
  ((await server.database.current.execute(query)) as unknown as { rows: unknown[] }).rows
/** The transactions that wait for another one right now. */
const stopped = async (): Promise<unknown[]> =>
  run(sql`SELECT 1 AS one FROM pg_stat_activity
    WHERE datname = current_database() AND wait_event_type = 'Lock'`)

const administer = async (path: string, body: object): Promise<Response> =>
  fetch(`${server.url}${path}`, {
    method: 'POST',
    headers: {
      ...asAdministrator.headers,
      'content-type': 'application/json',
      'idempotency-key': randomUUID(),
    },
    body: JSON.stringify(body),
  })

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

    const bodies = await Promise.all(
      pharmacies.map(async (every) => patient.reserveBody(requestId, every)),
    )
    const result = await atOnce(50, async (index) =>
      patient.send('/v1/reservations', bodies[index % bodies.length]),
    )
    expect(result).toEqual({ accepted: 1, reasons: new Set(['already-reserved']) })
    expect(await patient.reservations()).toHaveLength(1)
  })

  it('INV-04 of 50 simultaneous choices that overlap no medicine is reserved twice', async () => {
    const patient = new Patient(server)
    const requestId = await patient.ask(medicines.slice(0, 3))
    for (const every of pharmacies) await every.answer('available')
    // Every two of these choices have a medicine in common, so only one of them can win.
    const choices = [
      [0, 1],
      [1, 2],
      [0, 2],
      [0, 1, 2],
    ]
    const bodies = await Promise.all(
      pharmacies.flatMap((every) =>
        choices.map(async (places) => patient.reserveBody(requestId, every, places)),
      ),
    )
    const send = async (index: number) =>
      patient.send('/v1/reservations', bodies[index % bodies.length])
    const result = await atOnce(50, send)
    expect(result).toEqual({ accepted: 1, reasons: new Set(['already-reserved']) })
    expect(await patient.reservations()).toHaveLength(1)

    // Each medicine alone: all three are reserved, each of them once.
    const other = new Patient(server)
    const second = await other.ask(medicines.slice(0, 3))
    for (const every of pharmacies) await every.answer('available')
    const single = await Promise.all(
      [0, 1, 2].map(async (place) => other.reserveBody(second, pharmacy, [place])),
    )
    const each = await atOnce(30, async (index) =>
      other.send('/v1/reservations', single[index % single.length]),
    )
    expect(each).toEqual({ accepted: 3, reasons: new Set(['already-reserved']) })
    const held = (await other.reservations()).filter((own) => own.requestId === second)
    expect(new Set(held.flatMap(({ lineIds }) => lineIds)).size).toBe(3)
  })

  it('INV-05 of 20 simultaneous answers from one pharmacy exactly one counts', async () => {
    const patient = new Patient(server)
    await patient.ask(medicine)
    const path = await pharmacy.answerPath()
    const bodies = [
      await pharmacy.answerBody('available'),
      await pharmacy.answerBody('unavailable'),
    ]
    const result = await atOnce(20, async (index) => pharmacy.send(path, bodies[index % 2]))
    expect(result).toEqual({ accepted: 1, reasons: new Set(['already-answered']) })
  })

  it('INV-05 two people who answer for several medicines never mix their answers', async () => {
    const patient = new Patient(server)
    await patient.ask(medicines.slice(0, 3))
    const path = await pharmacy.answerPath()
    const { answers: yes } = await pharmacy.answerBody('available')
    const { answers: no } = await pharmacy.answerBody('unavailable')
    // In opposite orders, or they could wait for each other for ever.
    const bodies = [{ answers: yes }, { answers: no.toReversed() }]
    const result = await atOnce(20, async (index) => pharmacy.send(path, bodies[index % 2]))
    expect(result).toEqual({ accepted: 1, reasons: new Set(['already-answered']) })
    const [entry] = await pharmacy.board()
    expect(new Set(entry?.lines.map(({ answer }) => answer)).size).toBe(1)
  })

  it('INV-11 SAD 10.5 looking at offers while they change never blocks anybody', async () => {
    const patient = new Patient(server)
    await patient.ask(medicines.slice(0, 3))
    for (const every of pharmacies) await every.answer('available')
    const path = await pharmacy.changePath()
    const bodies = await Promise.all(
      [0, 1, 2].flatMap((place) => [
        pharmacy.changeBody('unavailable', place),
        pharmacy.changeBody('available', place),
      ]),
    )
    const result = await atOnce(40, async (index) =>
      index % 2
        ? fetch(`${server.url}/v1/requests`, { headers: { 'x-demo-as': `patient:${patient.id}` } })
        : pharmacy.send(path, bodies[(index / 2) % bodies.length]),
    )
    expect(result).toEqual({ accepted: 40, reasons: new Set() })
  })

  it.each(rounds)('FR-NOT-020 every page of a patient shows a new offer, round %i', async () => {
    const patient = new Patient(server)
    await patient.ask(medicine)
    await pharmacy.answer('available')
    const pages = await Promise.all(Array.from({ length: 6 }, async () => patient.requests()))
    expect(pages.map(([request]) => request?.offers.length)).toEqual([1, 1, 1, 1, 1, 1])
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
      const again = await patient.tryToReserve(requestId, pharmacy)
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
    'INV-08 FR-RES-020 either the pharmacy cancels or the patient does, round %i',
    async (round) => {
      const { patient, requestId, id } = await reserved()
      await pharmacy.setAside(id)
      const [winner, reason] = await oneWinner(round, {
        cancel: async () => patient.send(`/v1/reservations/${id}/cancel`),
        callOff: async () =>
          pharmacy.send(`${pharmacy.path}/reservations/${id}/call-off`, { reason: 'other' }),
      })
      expect(reason).toBe('wrong-state')
      const calledOff = winner === 'callOff'
      expect(await patient.ended()).toMatchObject([
        { requestId, state: calledOff ? 'called-off' : 'cancelled' },
      ])
      // The pharmacy that could not keep it has it no more, and the medicine is free (INV-04).
      expect((await patient.requests())[0]?.offers).toHaveLength(calledOff ? 0 : 1)
    },
  )

  it.each(rounds)(
    'INV-08 INV-15 FR-RES-022 it is handed over or refused, never both, round %i',
    async (round) => {
      const { patient, id } = await reserved()
      await pharmacy.setAside(id)
      const [reservation] = await patient.reservations()
      const code = reservation?.pickupCode
      const [winner, reason] = await oneWinner(round, {
        collect: async () => pharmacy.send(`${pharmacy.path}/reservations/${id}/collect`, { code }),
        refuse: async () =>
          pharmacy.send(`${pharmacy.path}/reservations/${id}/refuse`, { code, reason: 'clinical' }),
      })
      expect(reason).toBe('code-unknown')
      const collected = winner === 'collect'
      expect(await patient.reservations()).toMatchObject(collected ? [{ state: 'collected' }] : [])
      expect(await patient.ended()).toMatchObject(collected ? [] : [{ state: 'refused' }])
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
      const change = await pharmacy.changeBody('unavailable')
      const body = await patient.reserveBody(requestId, pharmacy)
      const [winner, reason] = await oneWinner(round, {
        change: async () => pharmacy.send(changePath, change),
        reserve: async () => patient.send('/v1/reservations', body),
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
      const body = await patient.reserveBody(requestId, pharmacy)
      const [winner, reason] = await oneWinner(round, {
        close: async () => patient.send(`/v1/requests/${requestId}/close`),
        reserve: async () => patient.send('/v1/reservations', body),
      })
      expect(reason).toBe(winner === 'close' ? 'wrong-state' : 'already-reserved')
      expect(await patient.requests()).toMatchObject([{ closed: winner === 'close' }])
    },
  )

  it.each(rounds)(
    'FR-ADM-042 a recall comes before or after a reservation, and never in between, round %i',
    async (round) => {
      const patient = new Patient(server)
      const requestId = await patient.ask(medicine)
      await pharmacy.answer('available')
      const body = await patient.reserveBody(requestId, pharmacy)
      const recall = {
        medicineId: medicine.id,
        brand: null,
        batch: null,
        authority: 'Ministry of Health',
        reference: String(round),
        issuedOn: '2026-12-30',
      }
      const [recorded, reserving] = await Promise.all([
        setTimeout(round % 2 ? 0 : round).then(async () => administer('/v1/recalls', recall)),
        setTimeout(round % 2 ? round : 0).then(async () => patient.send('/v1/reservations', body)),
      ])
      const [{ id } = { id: '' }] = recalls.parse(
        await (await fetch(`${server.url}/v1/recalls`, asAdministrator)).json(),
      )
      await administer(`/v1/recalls/${id}/end`, {})
      expect(recorded.status).toBe(200)
      // Neither of them may end in a deadlock, which would be an answer of 500.
      expect([201, 409]).toContain(reserving.status)
      expect(await patient.reservations()).toHaveLength(reserving.ok ? 1 : 0)
    },
  )

  it('INV-05 of many simultaneous changes one current answer remains', async () => {
    const patient = new Patient(server)
    await patient.ask(medicine)
    await pharmacy.answer('available')
    const path = await pharmacy.changePath()
    const bodies = [
      await pharmacy.changeBody('available'),
      await pharmacy.changeBody('unavailable'),
    ]
    const result = await atOnce(20, async (index) => pharmacy.send(path, bodies[index % 2]))
    expect(result).toEqual({ accepted: 20, reasons: new Set() })
    expect(await patient.requests()).toMatchObject([{ progress: { answered: 1 } }])
  })

  // The embedded database has one connection, so nothing can happen in between there.
  it.runIf(process.env['TEST_DATABASE_URL']).each(['answers', 'changes its answer'])(
    'SAD 10.5 whoever blocks a medicine can go on while a pharmacy %s',
    async (what) => {
      const patient = new Patient(server)
      const requestId = await patient.ask(medicine)
      const isChange = what !== 'answers'
      if (isChange) await pharmacy.answer('unavailable')
      const [path, body] = isChange
        ? [await pharmacy.changePath(), await pharmacy.changeBody('available')]
        : [await pharmacy.answerPath(), await pharmacy.answerBody('available')]
      const { promise: locked, resolve: isLocked } = Promise.withResolvers<void>()
      const { promise: waiting, resolve: goOn } = Promise.withResolvers<void>()
      const blocking = server.database.transaction(async () => {
        await run(sql`SELECT id FROM catalogue.product WHERE id = ${medicine.id} FOR UPDATE`)
        isLocked()
        await waiting
        // The answer waits for the medicine, and must not hold the request meanwhile.
        await run(sql`SELECT id FROM discovery.request WHERE id = ${requestId} FOR UPDATE NOWAIT`)
      })
      await locked
      const answer = pharmacy.send(path, body)
      await expect.poll(stopped, { timeout: 5000 }).toHaveLength(1).finally(goOn)
      await blocking
      expect((await answer).ok).toBe(true)
    },
  )

  // Each of them is held at the moment when the other one comes.
  it.runIf(process.env['TEST_DATABASE_URL']).each(['the recall', 'the handing over'])(
    'QS-23 FR-ADM-044 a recall and the handing over wait for each other, first %s',
    async (first) => {
      const { patient, id } = await reserved()
      await pharmacy.setAside(id)
      const code = (await patient.reservations())[0]?.pickupCode ?? ''
      const isRecallFirst = first === 'the recall'
      const record = sql`
        INSERT INTO catalogue.recall (product_id, batch, authority, reference, issued_on, recorded_at, recorded_by)
        SELECT ${medicine.id}, 'B12', 'Ministry of Health', '1', '2026-12-30', now(), held.by
        FROM (SELECT confirmed_by AS by FROM reservation.reservation WHERE id = ${id}) held`
      const collect = sql`
        UPDATE reservation.reservation SET state = 'COLLECTED', collected_at = now(),
          collected_by = confirmed_by WHERE id = ${id}`
      const { promise: done, resolve: isDone } = Promise.withResolvers<void>()
      const { promise: waiting, resolve: goOn } = Promise.withResolvers<void>()
      const blocking = bySystem(server, async () =>
        server.database.transaction(async () => {
          await run(isRecallFirst ? record : collect)
          isDone()
          await waiting
        }),
      )
      await done
      const second = isRecallFirst
        ? pharmacy.tryToCollect(id, code)
        : administer('/v1/recalls', {
            medicineId: medicine.id,
            brand: null,
            batch: 'B12',
            authority: 'Ministry of Health',
            reference: '1',
            issuedOn: '2026-12-30',
          })
      await expect.poll(stopped, { timeout: 5000 }).toHaveLength(1).finally(goOn)
      await blocking
      const { status } = await second
      const [{ id: recallId } = { id: '' }] = recalls.parse(
        await (await fetch(`${server.url}/v1/recalls`, asAdministrator)).json(),
      )
      await administer(`/v1/recalls/${recallId}/end`, {})
      // Whoever comes second sees what the first one did.
      expect(status).toBe(isRecallFirst ? 409 : 200)
      expect((await patient.reservations())[0]?.state).toBe(
        isRecallFirst ? 'confirmed' : 'collected',
      )
    },
  )
})
