import { randomUUID } from 'node:crypto'

import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { EndOverdueRequestsHandler } from '@/modules/discovery/application/commands/end-overdue-requests.handler.js'

import { asAdministrator, Patient, refusal, sampleData } from './people.js'
import { bySystem, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

interface Reserved {
  readonly patient: Patient
  readonly id: string
}

let server: TestServer
let medicines: Medicine[]
let one: Pharmacy
let two: Pharmacy

const run = async (statement: SQL): Promise<void> =>
  bySystem(server, async () => {
    await server.database.current.execute(statement)
  })
/** Somebody new each time, because of the limits. */
const ask = async (wanted: Medicine | Medicine[] = medicines[0] as Medicine) => {
  const patient = new Patient(server)
  return { patient, requestId: await patient.ask(wanted) }
}
/** What was reserved at the first pharmacy, for somebody new. */
async function reserve(): Promise<Reserved> {
  const { patient, requestId } = await ask()
  await one.answer('available')
  return { patient, id: await patient.reserve(requestId, one) }
}
/** Only after it was set aside. */
const codeOf = async ({ patient, id }: Reserved): Promise<string> =>
  (await patient.reservations()).find((each) => each.id === id)?.pickupCode ?? ''
const sentEarlier = async (requestId: string, by: SQL): Promise<void> =>
  run(sql`UPDATE discovery.broadcast SET created_at = created_at - ${by}
    WHERE request_id = ${requestId}`)

/** Its time is over, and the clock has come round. */
async function endTime(requestId: string): Promise<void> {
  await run(sql`
    UPDATE discovery.request
    SET submitted_at = submitted_at - interval '2 hours', expires_at = now()
    WHERE id = ${requestId}`)
  await run(sql`
    UPDATE discovery.broadcast SET answer_until = now() WHERE request_id = ${requestId}`)
  await server.app.get(EndOverdueRequestsHandler).execute()
}

beforeAll(async () => {
  server = await startServer(undefined, undefined, { demo: true, showsOwnNumbers: true })
  const data = await sampleData(server)
  medicines = data.medicines
  ;[one, two] = data.pharmacies
})
beforeEach(async () => run(sql`TRUNCATE discovery.request, reservation.reservation CASCADE`))
afterAll(async () => server.stop())

describe('FR-PHA-040 how a pharmacy answers', () => {
  const NOTHING = {
    received: 0,
    answered: 0,
    waiting: 0,
    secondsToAnswer: null,
    answers: 0,
    positive: 0,
  }

  it('has nothing to count at first', async () => {
    expect(await one.requestNumbers()).toEqual({ week: NOTHING, month: NOTHING })
  })

  it('counts requests once and answers for each medicine', async () => {
    await ask(medicines.slice(0, 2))
    await one.answer(['available', 'unavailable'])
    const closed = await ask()
    await closed.patient.close(closed.requestId)
    await ask()
    const { week, month } = await one.requestNumbers()
    expect(week).toMatchObject({ received: 3, answered: 1, waiting: 1, answers: 2, positive: 1 })
    expect(month).toEqual(week)
    // Each pharmacy has its own.
    expect((await two.requestNumbers()).week).toMatchObject({ received: 3, answered: 0 })
  })

  it('BR-01 some of the packs and another product are a yes, and only the newest answer counts', async () => {
    await ask()
    await one.answer('available')
    await one.change('unavailable')
    expect((await one.requestNumbers()).week).toMatchObject({ answers: 1, positive: 0 })
    await new Patient(server).ask(medicines[0] as Medicine, 3)
    await one.send(await one.answerPath(), { answers: [await one.some(1)] })
    await new Patient(server).askTyped({ name: 'Zorvakil' })
    await one.choose(medicines[1] as Medicine)
    expect((await one.requestNumbers()).week).toMatchObject({ answers: 3, positive: 2 })
  })

  it('BR-05 the time to answer is the median, to the first answer', async () => {
    for (const seconds of [60, 120, 3000]) {
      const { requestId } = await ask()
      await one.answer('available')
      await sentEarlier(requestId, sql`make_interval(secs => ${seconds})`)
    }
    const { secondsToAnswer } = (await one.requestNumbers()).week
    expect(secondsToAnswer).toBeGreaterThanOrEqual(120)
    expect(secondsToAnswer).toBeLessThan(125)
  })

  it('BR-05 a change an hour later does not make the first answer slower', async () => {
    const { requestId } = await ask()
    await one.answer('available')
    await server.database.transaction(async () => {
      // No answer can move in time, so only this test may do it.
      await server.database.current.execute(sql`SET LOCAL session_replication_role = replica`)
      const hour = sql`interval '1 hour'`
      await server.database.current.execute(sql`UPDATE discovery.broadcast
        SET created_at = created_at - ${hour} WHERE request_id = ${requestId}`)
      await server.database.current.execute(sql`UPDATE discovery.response
        SET created_at = created_at - ${hour} WHERE request_id = ${requestId}`)
    })
    await one.change('unavailable')
    expect((await one.requestNumbers()).week.secondsToAnswer).toBeLessThan(60)
  })

  it('ends after exactly 7 and 30 days', async () => {
    const minute = sql`interval '1 minute'`
    for (const by of [
      sql`interval '168 hours' - ${minute}`,
      sql`interval '168 hours' + ${minute}`,
      sql`interval '720 hours' - ${minute}`,
      sql`interval '720 hours' + ${minute}`,
    ]) {
      const { requestId } = await ask()
      await sentEarlier(requestId, sql`(${by})`)
    }
    const { week, month } = await one.requestNumbers()
    expect([week.received, month.received]).toEqual([1, 3])
  })

  it('FR-REQ-043 nor does the end of its time show whether it is held elsewhere', async () => {
    const seen = []
    for (const isReserved of [false, true]) {
      const { patient, requestId } = await ask()
      await two.answer('available')
      if (isReserved) await patient.reserve(requestId, two)
      await endTime(requestId)
      const { rows } = (await server.database.current.execute(
        sql`SELECT state FROM discovery.request WHERE id = ${requestId}`,
      )) as unknown as { rows: unknown[] }
      expect(rows).toEqual([{ state: isReserved ? 'HOLDING' : 'EXPIRED' }])
      seen.push(await one.requestNumbers())
      await run(sql`TRUNCATE discovery.request, reservation.reservation CASCADE`)
    }
    expect(seen[0]?.week).toMatchObject({ received: 1, answered: 0, waiting: 0 })
    expect(seen[1]).toEqual(seen[0])
  })

  it('FR-REQ-043 does not show that somebody else was faster', async () => {
    const { patient, requestId } = await ask()
    const before = await one.requestNumbers()
    expect(before.week).toMatchObject({ received: 1, waiting: 1 })
    await two.answer('available')
    expect(await one.requestNumbers()).toEqual(before)
    const id = await patient.reserve(requestId, two)
    expect(await one.requestNumbers()).toEqual(before)
    await two.decline(id, 'out-of-stock')
    expect(await one.requestNumbers()).toEqual(before)
  })

  it('does not wait any more once the time is over', async () => {
    const { requestId } = await ask()
    await run(sql`UPDATE discovery.broadcast
      SET created_at = created_at - interval '1 day', answer_until = now() - interval '1 second'
      WHERE request_id = ${requestId}`)
    expect((await one.requestNumbers()).week).toMatchObject({ received: 1, waiting: 0 })
  })
})

describe('FR-PHA-040 what became of reservations', () => {
  it('counts each one once, by its end', async () => {
    await reserve()
    await one.setAside((await reserve()).id)
    const declined = await reserve()
    await one.decline(declined.id, 'out-of-stock')
    const [collected, calledOff, cancelled, refused, stopped] = [
      await reserve(),
      await reserve(),
      await reserve(),
      await reserve(),
      await reserve(),
    ]
    for (const { id } of [collected, calledOff, cancelled, refused, stopped]) await one.setAside(id)
    await one.collect(collected.id, await codeOf(collected))
    await one.callOff(calledOff.id, 'out-of-stock')
    await cancelled.patient.cancel(cancelled.id)
    await one.refuse(refused.id, await codeOf(refused), 'prescription')
    await run(sql`UPDATE reservation.reservation SET state = 'CANCELLED_BY_PHARMACY',
      cancel_reason = 'PHARMACY_INACTIVE', ended_at = now() WHERE id = ${stopped.id}`)
    const lapsed = await reserve()
    await run(sql`UPDATE reservation.reservation SET created_at = created_at - interval '1 hour',
      confirm_by = confirm_by - interval '1 hour' WHERE id = ${lapsed.id}`)
    await run(sql`UPDATE reservation.reservation SET state = 'LAPSED', ended_at = confirm_by
      WHERE id = ${lapsed.id}`)
    const { week, month } = await one.reservationNumbers()
    expect(week).toEqual({
      made: 9,
      setAside: 6,
      waiting: 1,
      held: 1,
      collected: 1,
      declined: 1,
      lapsed: 1,
      calledOff: 1,
      otherwise: 3,
    })
    expect(month).toEqual(week)
    expect((await two.reservationNumbers()).week).toMatchObject({ made: 0, otherwise: 0 })
  })

  it('BR-02 one that ends before the pharmacy has decided is only "in another way"', async () => {
    const early = await reserve()
    await early.patient.cancel(early.id)
    expect((await one.reservationNumbers()).week).toMatchObject({
      made: 1,
      setAside: 0,
      declined: 0,
      lapsed: 0,
      otherwise: 1,
    })
  })

  it('ends after exactly 7 and 30 days', async () => {
    for (const hours of [167, 169, 719, 721]) {
      const { id } = await reserve()
      await run(sql`UPDATE reservation.reservation
        SET created_at = created_at - make_interval(hours => ${hours}) WHERE id = ${id}`)
    }
    const { week, month } = await one.reservationNumbers()
    expect([week.made, month.made]).toEqual([1, 3])
  })
})

describe('FR-PHA-041 who sees them', () => {
  const PATHS = ['broadcasts/numbers', 'reservations/numbers']

  it.each(PATHS)(
    'no administrator gets zeros for a pharmacy that does not exist: %s',
    async (path) => {
      const at = (id: string) => fetch(`${server.url}/v1/pharmacies/${id}/${path}`, asAdministrator)
      expect((await at(one.id)).status).toBe(200)
      expect(await refusal(at(randomUUID()))).toEqual({ status: 404, code: 'not-found' })
    },
  )

  it('CR-39 during the study, only administrators', async () => {
    const study = await startServer(undefined, undefined, { demo: true })
    try {
      const [own] = (await sampleData(study)).pharmacies
      expect((await own.profile()).showsNumbers).toBe(false)
      for (const path of PATHS) {
        const address = `${study.url}/v1/pharmacies/${own.id}/${path}`
        const asOwner = { headers: { 'x-demo-as': `pharmacy:${own.number}` } }
        expect(await refusal(fetch(address, asOwner))).toEqual({ status: 403, code: 'forbidden' })
        expect((await fetch(address, asAdministrator)).status).toBe(200)
      }
    } finally {
      await study.stop()
    }
  })

  it('after it, the pharmacy is told that it may look', async () => {
    expect((await one.profile()).showsNumbers).toBe(true)
  })
})
