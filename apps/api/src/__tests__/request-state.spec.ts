import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { RequestRepository } from '@/modules/discovery/application/ports/request.repository.js'

import { bySystem, startServer } from './server.js'

import type { TestServer } from './server.js'

const STATES = ['DRAFT', 'OPEN', 'SATISFIED', 'HOLDING', 'CLOSED', 'EXPIRED']
/** The time that is left, seen from the transaction, down to the smallest step. */
const LEFT = ['-1 hour', '-1 microsecond', '0', '1 microsecond', '1 hour']
/** What the first and the second medicine of the request have behind them. */
const HISTORY = [
  [],
  ['CANCELLED_BY_PATIENT'],
  ['PENDING_CONFIRMATION'],
  ['DECLINED', 'CONFIRMED'],
  ['CONFIRMED', 'PENDING_CONFIRMATION'],
  ['COLLECTED'],
  ['COLLECTED', 'COLLECTED'],
  ['COLLECTED', 'CONFIRMED'],
] as const
const HOLDS = new Set<string>(['PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED'])

let server: TestServer
beforeAll(async () => {
  server = await startServer()
})
afterAll(async () => server.stop())

class Undo extends Error {}

/** In a transaction that is undone, without the triggers: they would refuse most of these. */
async function trying(work: () => Promise<void>): Promise<void> {
  const run = bySystem(server, async () => {
    await server.database.current.execute(sql`SET LOCAL session_replication_role = replica`)
    await work()
    throw new Undo()
  })
  await expect(run).rejects.toThrow(Undo)
}

const query = async (statement: ReturnType<typeof sql>): Promise<Record<string, unknown>[]> =>
  ((await server.database.current.execute(statement)) as { rows: Record<string, unknown>[] }).rows

let added = 0
async function addRequest(state: string, left: string, history: readonly string[]) {
  added += 1
  // Digits as letters: a reference has no 0 and no 1.
  const reference = `R-${[...String(added).padStart(5, '0')].map((digit) => 'ABCDEFGHJK'[Number(digit)]).join('')}`
  const [request] = await query(sql`
    INSERT INTO discovery.request
      (public_ref, patient_id, state, submitted_at, expires_at, param_version)
    VALUES (${reference}, gen_random_uuid(), ${state},
      CASE WHEN ${state} <> 'DRAFT' THEN now() - interval '2 hours' END,
      CASE WHEN ${state} <> 'DRAFT' THEN now() + ${left}::interval END, 1)
    RETURNING id`)
  const id = String(request?.['id'])
  const lines = await query(sql`
    INSERT INTO discovery.request_line (request_id, position, product_id, quantity)
    SELECT ${id}, n, gen_random_uuid(), 1 FROM generate_series(1, 2) n RETURNING id`)
  for (const [index, reserved] of history.entries()) {
    const isConfirmed = reserved === 'CONFIRMED' || reserved === 'COLLECTED'
    const hasEnded = reserved === 'DECLINED' || reserved === 'CANCELLED_BY_PATIENT'
    await query(sql`
      WITH r AS (
        INSERT INTO reservation.reservation
          (request_id, patient_id, pharmacy_id, state, pickup_code, confirm_by, confirmed_at,
           expires_at, remind_at, collected_at, ended_at, decline_reason, param_version)
        VALUES (${id}, gen_random_uuid(), gen_random_uuid(), ${reserved}, 'ABCDEF', now(),
          CASE WHEN ${isConfirmed} THEN now() END, CASE WHEN ${isConfirmed} THEN now() END,
          CASE WHEN ${isConfirmed} THEN now() - interval '20 minutes' END,
          CASE WHEN ${reserved === 'COLLECTED'} THEN now() END,
          CASE WHEN ${hasEnded} THEN now() END,
          CASE WHEN ${reserved === 'DECLINED'} THEN 'OTHER' END, 1)
        RETURNING id)
      INSERT INTO reservation.reservation_line
        (reservation_id, request_id, request_line_id, response_id, product_id, quantity, holds_line)
      SELECT r.id, ${id}, ${String(lines[index]?.['id'])}, gen_random_uuid(), gen_random_uuid(), 1,
        ${HOLDS.has(reserved)} FROM r`)
  }
  return id
}

describe('SRS §7.3.1 the application and the database work out the same state', () => {
  it.each(STATES)('for a request that is %s', async (state) => {
    const requests = server.app.get(RequestRepository, { strict: false })
    const seen: string[] = []
    await trying(async () => {
      for (const left of state === 'DRAFT' ? ['0'] : LEFT) {
        for (const history of HISTORY) {
          const id = await addRequest(state, left, history)
          const [inDatabase] = await query(sql`
            SELECT discovery.state_now(r) AS now, discovery.settled_state(r) AS settled
            FROM discovery.request r WHERE r.id = ${id}`)
          const request = await requests.load(id)
          const now = request?.state
          request?.settle()
          expect({ left, history, now, settled: request?.state }).toEqual({
            left,
            history,
            ...inDatabase,
          })
          seen.push(`${now} ${request?.state}`)
        }
      }
    })
    expect(seen).toHaveLength(state === 'DRAFT' ? HISTORY.length : LEFT.length * HISTORY.length)
  })

  it('stores the end of a request as soon as somebody locks it', async () => {
    const requests = server.app.get(RequestRepository, { strict: false })
    await trying(async () => {
      const id = await addRequest('OPEN', '-1 microsecond', ['CONFIRMED'])
      await requests.load(id)
      expect(await query(sql`SELECT state FROM discovery.request WHERE id = ${id}`)).toEqual([
        { state: 'HOLDING' },
      ])
    })
  })

  it('SAD §10.5 refuses to change a request without its lock', async () => {
    const requests = server.app.get(RequestRepository, { strict: false })
    await expect(requests.load('00000000-0000-4000-8000-000000000000')).rejects.toThrow(
      'inside a transaction',
    )
    await expect(requests.endOverdue()).rejects.toThrow('inside a transaction')
    for (const change of [sql`state = 'CLOSED'`, sql`reopened = reopened + 1`]) {
      await trying(async () => {
        const id = await addRequest('OPEN', '1 hour', [])
        const request = await requests.load(id)
        if (!request) throw new Error('Expected a request')
        await query(sql`UPDATE discovery.request SET ${change} WHERE id = ${id}`)
        request.close()
        await expect(requests.save(request)).rejects.toThrow('without its lock')
      })
    }
  })
})
