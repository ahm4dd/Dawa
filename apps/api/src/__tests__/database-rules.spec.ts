import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { memberOf, Patient, sampleData } from './people.js'
import { bySystem, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

// These tests go around the application, straight to the database (SAD §10.3): the
// rules must hold even when the code above them is wrong.
let server: TestServer
let one: Pharmacy
let two: Pharmacy
let patientId = ''
let medicine: Medicine
let requestId: string
let reservationId: string

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  ;[one, two] = pharmacies
  const patient = new Patient(server)
  const [first] = medicines
  if (!first) throw new Error('No sample medicines')
  medicine = first
  patientId = patient.id
  requestId = await patient.ask(medicine, 2)
  await one.answer('available')
  await two.answer('available')
  reservationId = await patient.reserve(requestId, one)
})
afterAll(async () => server.stop())

/** The reason why PostgreSQL refused a statement. */
async function refused(statement: SQL): Promise<string> {
  try {
    await bySystem(server, async () => server.database.current.execute(statement))
  } catch (error) {
    const { cause } = error as { cause: { message: string } }
    return cause.message
  }
  return 'accepted'
}

const change = (table: string, id: string, state: string): SQL =>
  sql`UPDATE ${sql.raw(table)} SET state = ${state} WHERE id = ${id}`

const newReservation = (code: string, pharmacy: Pharmacy, patient = patientId): SQL => sql`
  INSERT INTO reservation.reservation
    (request_id, patient_id, pharmacy_id, pickup_code, confirm_by, param_version)
  VALUES (${requestId}, ${patient}, ${pharmacy.id}, ${code}, now(), 1)`

const lineFrom = (pharmacy: Pharmacy, quantity: number): SQL => sql`
  WITH r AS (${newReservation('ZZZZZZ', two)} RETURNING id)
  INSERT INTO reservation.reservation_line
    (reservation_id, request_id, request_line_id, response_id, product_id, quantity)
  SELECT r.id, l.request_id, l.id, a.id, l.product_id, ${quantity}
  FROM r, discovery.request_line l
  JOIN discovery.response a ON a.request_line_id = l.id AND a.pharmacy_id = ${pharmacy.id}`

describe('rules the database keeps by itself', () => {
  it('INV-02 a pharmacy is asked once per request', async () => {
    expect(
      await refused(sql`
        INSERT INTO discovery.broadcast (request_id, pharmacy_id, answer_until)
        VALUES (${requestId}, ${one.id}, now())`),
    ).toContain('inv02_asked_once')
  })

  it('INV-05 a pharmacy has one current answer per medicine', async () => {
    expect(
      await refused(sql`
        INSERT INTO discovery.response (request_id, request_line_id, pharmacy_id, status, answered_by)
        SELECT request_id, id, ${one.id}, 'UNAVAILABLE', ${memberOf(one)} FROM discovery.request_line`),
    ).toContain('inv05_one_current_response')
  })

  it('INV-08 states never skip a step', async () => {
    expect(await refused(change('discovery.request', requestId, 'CLOSED'))).toContain('INV-08')
    expect(await refused(change('discovery.request', requestId, 'DRAFT'))).toContain('INV-08')
    expect(await refused(change('reservation.reservation', reservationId, 'COLLECTED'))).toContain(
      'INV-08',
    )
  })

  it('INV-07 an answer cannot be replaced while a reservation needs it', async () => {
    const replace = sql`
      UPDATE discovery.response SET superseded_at = now() WHERE pharmacy_id = ${one.id}`
    expect(await refused(replace)).toContain('INV-07')
  })

  it('FR-RSP-012 a given answer cannot be rewritten', async () => {
    const rewrite = sql`
      UPDATE discovery.response SET status = 'UNAVAILABLE', quantity = NULL
      WHERE pharmacy_id = ${two.id}`
    expect(await refused(rewrite)).toContain('FR-RSP-012')
  })

  it('FR-RES-007 a declined reservation needs a reason', async () => {
    expect(
      await refused(sql`
        UPDATE reservation.reservation SET state = 'DECLINED', ended_at = now(), declined_by = ${memberOf(one)}
        WHERE id = ${reservationId}`),
    ).toContain('reservation_declined_check')
  })

  it('FR-PHA-020 a pause cannot end before it starts, or without a start', async () => {
    expect(
      await refused(sql`
        UPDATE pharmacy.pharmacy
        SET paused_at = now(), paused_until = now(), paused_by = ${memberOf(one)}
        WHERE id = ${one.id}`),
    ).toContain('pharmacy_pause_check')
    expect(await refused(sql`UPDATE pharmacy.pharmacy SET paused_until = now()`)).toContain(
      'pharmacy_pause_check',
    )
  })

  it('INV-15 two active reservations of a pharmacy never share a code', async () => {
    const [row] = (
      (await server.database.current.execute(
        sql`SELECT pickup_code FROM reservation.reservation WHERE id = ${reservationId}`,
      )) as unknown as { rows: { pickup_code: string }[] }
    ).rows
    const code = row?.pickup_code ?? ''
    expect(await refused(newReservation(code, one))).toContain('inv15_active_pickup_code')
  })

  it('INV-25 a submitted request keeps its medicines', async () => {
    expect(await refused(sql`UPDATE discovery.request_line SET quantity = 9`)).toContain('INV-25')
    expect(await refused(sql`DELETE FROM discovery.request_line`)).toContain('INV-25')
  })

  it('INV-27 a reservation takes only what that pharmacy offered', async () => {
    expect(await refused(lineFrom(one, 1))).toContain('INV-27')
    expect(await refused(lineFrom(two, 3))).toContain('INV-27')
  })

  it('INV-27 a reservation belongs to the patient of its request', async () => {
    const other = new Patient(server)
    await other.ask(medicine)
    expect(await refused(newReservation('YYYYYY', two, other.id))).toContain('inv27_own_request')
  })

  it('INV-04 a medicine is held by one reservation, although pharmacy two offered it', async () => {
    expect(await refused(lineFrom(two, 2))).toContain('inv04_one_holder')
  })

  it('INV-04 INV-08 an ended reservation gives the medicine free and stays ended', async () => {
    const end = sql`
      UPDATE reservation.reservation SET state = 'CANCELLED_BY_PATIENT', ended_at = now()
      WHERE id = ${reservationId}`
    expect(await refused(end)).toBe('accepted')
    expect(await refused(lineFrom(two, 2))).toBe('accepted')
    for (const state of ['PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED', 'DECLINED']) {
      expect(await refused(change('reservation.reservation', reservationId, state))).toContain(
        'INV-08',
      )
    }
  })
})
