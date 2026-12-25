import { randomUUID } from 'node:crypto'

import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { Patient, sampleData } from './people.js'
import { startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { SQL } from 'drizzle-orm'

// These tests go around the application, straight to the database (SAD §10.3): the
// rules must hold even when the code above them is wrong.
let server: TestServer
let one: Pharmacy
let two: Pharmacy
let requestId: string
let reservationId: string

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  ;[one, two] = pharmacies
  const patient = new Patient(server)
  const [medicine] = medicines
  if (!medicine) throw new Error('No sample medicines')
  requestId = await patient.ask(medicine, 2)
  await one.answer('available')
  await two.answer('available')
  reservationId = await patient.reserve(requestId, one)
})
afterAll(async () => server.stop())

/** The reason why PostgreSQL refused a statement. */
async function refused(statement: SQL): Promise<string> {
  try {
    await server.database.current.execute(statement)
  } catch (error) {
    const { cause } = error as { cause: { message: string } }
    return cause.message
  }
  return 'accepted'
}

const change = (table: string, id: string, state: string): SQL =>
  sql`UPDATE ${sql.raw(table)} SET state = ${state} WHERE id = ${id}`

const newReservation = (code: string, pharmacy: Pharmacy): SQL => sql`
  INSERT INTO reservation.reservation (request_id, patient_id, pharmacy_id, pickup_code, confirm_by)
  VALUES (${requestId}, ${randomUUID()}, ${pharmacy.id}, ${code}, now())`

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
        INSERT INTO discovery.response (request_id, request_line_id, pharmacy_id, status)
        SELECT request_id, id, ${one.id}, 'UNAVAILABLE' FROM discovery.request_line`),
    ).toContain('inv05_one_current_response')
  })

  it('INV-08 states never go back or skip a step', async () => {
    expect(await refused(change('discovery.request', requestId, 'OPEN'))).toContain('INV-08')
    expect(await refused(change('reservation.reservation', reservationId, 'COLLECTED'))).toContain(
      'INV-08',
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

  it('INV-04 a medicine is held by one reservation, although pharmacy two offered it', async () => {
    expect(await refused(lineFrom(two, 2))).toContain('inv04_one_holder')
  })
})
