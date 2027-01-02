import { createHash, createHmac, randomUUID } from 'node:crypto'

import { alertDevices, created, recalls } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { AlertAboutRecallHandler } from '@/modules/notification/application/commands/alert-about-recall.handler.js'
import { AlertAboutRequestHandler } from '@/modules/notification/application/commands/alert-about-request.handler.js'
import { AlertAboutReservationHandler } from '@/modules/notification/application/commands/alert-about-reservation.handler.js'
import { DeliverAlertHandler } from '@/modules/notification/application/commands/deliver-alert.handler.js'
import { SpreadRecallHandler } from '@/modules/reservation/application/commands/spread-recall.handler.js'

import { asAdministrator, Patient, Pharmacy, sampleData } from './people.js'
import { PushService } from './push-service.js'
import { bySystem, startServer } from './server.js'
import { Subscriber } from './subscriber.js'

import type { Taken } from './push-service.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

const DEVICES = '/v1/alerts/devices'
/** A job can wait 2 seconds until the queue looks again. */
const SOON = { timeout: 5000, interval: 20 }

interface Stored {
  readonly id: string
  readonly kind: string
  readonly round: number
  readonly failure: string | null
  readonly isSent: boolean
  readonly seconds: number
}

let server: TestServer
let service: PushService
let medicine: Medicine
let another: Medicine
let one: Pharmacy
let two: Pharmacy

beforeAll(async () => {
  service = await PushService.start()
  server = await startServer(undefined, undefined, { demo: true, pushTestService: service.url })
  const { medicines, pharmacies } = await sampleData(server)
  ;[medicine, another] = medicines as [Medicine, Medicine]
  ;[one, two] = pharmacies
})
afterEach(async () => {
  await server.database.current.execute(sql`DELETE FROM notify.target`)
  for (const pharmacy of [one, two]) await pharmacy.resume()
  service.answers.clear()
})
afterAll(async () => {
  await server.stop()
  await service.stop()
})

/** A phone with alerts. Its test alert has arrived already, so everything after it is for work. */
async function phoneOf(pharmacy: Pharmacy): Promise<Subscriber> {
  const phone = new Subscriber(service)
  const { serverKey } = alertDevices.parse(JSON.parse(await pharmacy.read(DEVICES)))
  const answer = await pharmacy.send(DEVICES, phone.details(serverKey ?? ''))
  created.parse(await answer.json())
  await vi.waitFor(() => expect(service.at(phone.path)).toHaveLength(1), SOON)
  service.taken.length = 0
  return phone
}
const alertFor = async ({ path }: Subscriber, count = 1): Promise<Taken> =>
  vi.waitFor(() => {
    const all = service.at(path)
    expect(all).toHaveLength(count)
    return all.at(-1) as Taken
  }, SOON)
const stored = async (phone: Subscriber): Promise<Stored[]> => {
  const { rows } = (await server.database.current.execute(sql`
    SELECT d.id, d.kind, d.round, d.failure, d.sent_at IS NOT NULL AS "isSent",
      extract(epoch FROM d.expires_at - d.created_at)::int AS seconds
    FROM notify.delivery d JOIN notify.target t ON t.id = d.target_id
    WHERE d.kind <> 'TEST' AND t.endpoint = ${service.url + phone.path}
    ORDER BY d.round`)) as { rows: Stored[] }
  return rows
}
/** What a push service could work out by itself. */
const guessesOf = (endpoint: string, pharmacy: number): string[] =>
  [
    createHash('sha256').update(`${endpoint} request ${pharmacy}`),
    createHash('sha256').update(`request ${pharmacy}`),
    createHmac('sha256', endpoint).update(`request ${pharmacy}`),
  ].map((hash) => hash.digest('base64url').slice(0, 32))
const deliver = async (id = ''): Promise<void> =>
  server.app.get(DeliverAlertHandler, { strict: false }).execute(id)
/** A request that this pharmacy has answered with yes, and a reservation there. */
async function reserveAt(
  pharmacy: Pharmacy,
  phone?: Subscriber,
  wanted = medicine,
): Promise<string> {
  const patient = new Patient(server)
  const requestId = await patient.ask(wanted)
  // After the answer, nobody would need this alert any more.
  if (phone) await alertFor(phone)
  await pharmacy.answer('available')
  return patient.reserve(requestId, pharmacy)
}
/** Instead of waiting: this was reserved an hour earlier. */
const letConfirmTimePass = async (id: string): Promise<unknown> =>
  server.database.current.execute(sql`
    UPDATE reservation.reservation SET created_at = created_at - interval '1 hour',
      confirm_by = confirm_by - interval '1 hour' WHERE id = ${id}`)

describe('FR-NOT-001 a new request', () => {
  it('INV-20 rings at every pharmacy that was asked, and says only what it is and where', async () => {
    const [first, second] = [await phoneOf(one), await phoneOf(two)]
    await new Patient(server).ask(medicine)
    const token = expect.any(String) as string
    expect(first.read(await alertFor(first))).toEqual({
      kind: 'request',
      pharmacy: one.number,
      token,
    })
    expect(second.read(await alertFor(second))).toEqual({
      kind: 'request',
      pharmacy: two.number,
      token,
    })
    await vi.waitFor(async () => expect((await stored(first))[0]?.isSent).toBe(true), SOON)
  })

  it('reaches two phones of one person, and not a pharmacy that is paused', async () => {
    const phones = [await phoneOf(one), await phoneOf(one)]
    const quiet = await phoneOf(two)
    await two.pause(30)
    await new Patient(server).ask(medicine)
    for (const phone of phones) await alertFor(phone)
    expect(service.at(quiet.path)).toEqual([])
  })

  it('T-26 the push service learns nothing from the topic', async () => {
    const phones = [await phoneOf(one), await phoneOf(one)]
    await new Patient(server).ask(medicine)
    const topics: unknown[] = []
    for (const phone of phones) topics.push((await alertFor(phone)).headers['topic'])
    expect(topics).toEqual(topics.map(() => expect.stringMatching(/^[\w-]{32}$/u) as string))
    // Otherwise it could see who works at the same pharmacy.
    expect(new Set(topics).size).toBe(2)
    // It knows the address of a phone, and could try every kind and pharmacy.
    for (const [index, { path }] of phones.entries()) {
      expect(guessesOf(service.url + path, one.number)).not.toContain(topics[index])
    }
  })

  it('FR-NOT-011 a job that runs twice sends nothing twice', async () => {
    const phone = await phoneOf(one)
    const requestId = await new Patient(server).ask(medicine)
    await alertFor(phone)
    const again = server.app.get(AlertAboutRequestHandler, { strict: false })
    await again.execute(requestId, one.id)
    await vi.waitFor(async () => expect((await stored(phone))[0]?.isSent).toBe(true), SOON)
    expect(await stored(phone)).toHaveLength(1)
    await deliver((await stored(phone))[0]?.id)
    expect(service.at(phone.path)).toHaveLength(1)
  })
})

/** Returns its ID. */
async function recallIt(batch: string): Promise<string> {
  const headers = { ...asAdministrator.headers, 'content-type': 'application/json' }
  const body = {
    medicineId: medicine.id,
    brand: null,
    batch,
    authority: 'Ministry of Health',
    reference: '12/2027',
    issuedOn: '2026-12-30',
  }
  const url = `${server.url}/v1/recalls`
  const answer = await fetch(url, {
    method: 'POST',
    headers: { ...headers, 'idempotency-key': randomUUID() },
    body: JSON.stringify(body),
  })
  expect(answer.status).toBe(200)
  const [newest] = recalls.parse(await (await fetch(url, asAdministrator)).json())
  return newest?.id ?? ''
}

describe('FR-ADM-044 a recall of a medicine that a pharmacy holds', () => {
  it('rings there once, without the medicine, and not where nobody has reserved it', async () => {
    // It holds another medicine. Nothing else may still be on its way to it later, so each pharmacy
    // is asked alone.
    const quiet = await phoneOf(two)
    await one.pause(30)
    await reserveAt(two, quiet, another)
    await alertFor(quiet, 2)
    await one.resume()
    await two.pause(30)
    const phone = await phoneOf(one)
    // Twice: one alert is enough for both of them.
    for (const _ of [1, 2]) {
      service.taken.length = 0
      await reserveAt(one, phone)
      await alertFor(phone, 2)
    }
    await vi.waitFor(async () => expect(await stored(phone)).toHaveLength(4), SOON)
    await vi.waitFor(async () => {
      expect((await stored(phone)).every(({ isSent }) => isSent)).toBe(true)
    }, SOON)
    const before = service.at(phone.path).length
    await two.resume()
    service.taken.length = 0
    const recallId = await recallIt('B12')
    expect(phone.read(await alertFor(phone))).toEqual({
      kind: 'recall',
      pharmacy: one.number,
      token: expect.any(String) as string,
    })
    expect(before).toBeGreaterThan(0)
    // The job can run twice.
    await server.app.get(AlertAboutRecallHandler, { strict: false }).execute(recallId, one.id)
    await server.app.get(SpreadRecallHandler, { strict: false }).execute(recallId)
    await vi.waitFor(
      async () =>
        expect((await stored(phone)).filter(({ kind }) => kind === 'RECALL')).toMatchObject([
          { isSent: true },
        ]),
      SOON,
    )
    expect(service.at(phone.path)).toHaveLength(1)
    expect(service.at(quiet.path)).toEqual([])
  })

  it('FR-NOT-032 is not sent any more once the recall has ended', async () => {
    const phone = await phoneOf(one)
    await reserveAt(one)
    service.answers.set(phone.path, 500)
    const recallId = await recallIt('B13')
    const waiting = async (): Promise<Stored | undefined> =>
      (await stored(phone)).find(({ kind }) => kind === 'RECALL')
    await vi.waitFor(async () => expect((await waiting())?.failure).toBe('500'), SOON)
    const headers = { ...asAdministrator.headers, 'idempotency-key': randomUUID() }
    await fetch(`${server.url}/v1/recalls/${recallId}/end`, { method: 'POST', headers })
    service.answers.clear()
    await deliver((await waiting())?.id)
    // Not sent, and the refusal before stays known.
    expect(await waiting()).toMatchObject({ failure: '500', isSent: false })
  })
})

/** As if its turn came only now. */
const forgetRefusals = async () =>
  bySystem(server, async () =>
    server.database.current.execute(
      sql`UPDATE notify.delivery SET failed_at = NULL, failure = NULL`,
    ),
  )

describe('FR-NOT-032 a request alert that waits is not sent any more', () => {
  const endings: [string, (patient: Patient, requestId: string) => Promise<void>][] = [
    ['after an answer', async () => one.answer('unavailable')],
    ['after the patient has closed it', async (patient, requestId) => patient.close(requestId)],
    ['during a pause', async () => one.pause(30)],
    [
      'when somebody else has reserved it',
      async (patient, requestId) => {
        await two.answer('available')
        await patient.reserve(requestId, two)
      },
    ],
  ]
  it.each(endings)('%s', async (_when, end) => {
    const phone = await phoneOf(one)
    service.answers.set(phone.path, 500)
    const patient = new Patient(server)
    const requestId = await patient.ask(medicine)
    await vi.waitFor(async () => expect((await stored(phone))[0]?.failure).toBe('500'), SOON)
    await end(patient, requestId)
    await forgetRefusals()
    service.answers.clear()
    const count = service.at(phone.path).length
    await deliver((await stored(phone))[0]?.id)
    expect(service.at(phone.path)).toHaveLength(count)
    expect(await stored(phone)).toMatchObject([{ failure: 'not needed', isSent: false }])
  })

  it('FR-PHA-032 to a person whom the owner has removed', async () => {
    const phone = await phoneOf(one)
    const colleague = randomUUID()
    await bySystem(server, async () => {
      const db = server.database.current
      await db.execute(sql`INSERT INTO identity.account (id, kind, name, is_demo)
        VALUES (${colleague}, 'staff', 'Colleague', true)`)
      await db.execute(sql`INSERT INTO pharmacy.staff_membership (pharmacy_id, account_id, role)
        VALUES (${one.id}, ${colleague}, 'ASSISTANT')`)
      await db.execute(sql`UPDATE notify.target SET account_id = ${colleague}`)
    })
    service.answers.set(phone.path, 500)
    await new Patient(server).ask(medicine)
    await vi.waitFor(async () => expect((await stored(phone))[0]?.failure).toBe('500'), SOON)
    const removed = await one.send(`${one.path}/staff/${colleague}/remove`, {})
    expect(removed.status).toBe(200)
    await forgetRefusals()
    service.answers.clear()
    const count = service.at(phone.path).length
    await deliver((await stored(phone))[0]?.id)
    expect(service.at(phone.path)).toHaveLength(count)
    expect(await stored(phone)).toMatchObject([{ failure: 'not needed', isSent: false }])
  })
})

describe('FR-NOT-016 a reservation', () => {
  it('rings at its pharmacy only, and is good until the next time', async () => {
    const other = await phoneOf(two)
    const phone = await phoneOf(one)
    await reserveAt(one, phone)
    await alertFor(phone, 2)
    await alertFor(other)
    expect(service.at(phone.path).map((each) => phone.read(each))).toMatchObject([
      { kind: 'request' },
      { kind: 'reservation', pharmacy: one.number },
    ])
    expect(other.read(await alertFor(other))).toMatchObject({ kind: 'request' })
    const reserved = (await stored(phone)).filter(({ kind }) => kind === 'RESERVATION')
    expect(reserved).toMatchObject([{ round: 1, seconds: 120 }])
  })

  it('is announced again while it waits, each time once, and not after it is set aside', async () => {
    const phone = await phoneOf(one)
    const id = await reserveAt(one, phone)
    await alertFor(phone, 2)
    const again = server.app.get(AlertAboutReservationHandler, { strict: false })
    await again.execute(id, one.id, 2)
    await again.execute(id, one.id, 2)
    await alertFor(phone, 3)
    await one.setAside(id)
    await again.execute(id, one.id, 3)
    const rounds = (await stored(phone)).filter(({ kind }) => kind === 'RESERVATION')
    expect(rounds.map(({ round }) => round)).toEqual([1, 2])
  })

  it('does not ring once its time is over, also before the clock has ended it', async () => {
    const phone = await phoneOf(one)
    const id = await reserveAt(one, phone)
    await alertFor(phone, 2)
    await letConfirmTimePass(id)
    await server.app.get(AlertAboutReservationHandler, { strict: false }).execute(id, one.id, 2)
    expect((await stored(phone)).map(({ round }) => round)).toEqual([1, 1])
  })

  it('plans the next time by itself', async () => {
    const id = await reserveAt(one)
    await vi.waitFor(async () => {
      const { rows } = (await server.database.current.execute(sql`
        SELECT data ->> 'round' AS round, extract(epoch FROM start_after - now())::int AS seconds
        FROM pgboss.job WHERE name = 'reservation-reminder' AND data ->> 'reservationId' = ${id}`)) as {
        rows: { round: string; seconds: number }[]
      }
      expect(rows.map(({ round }) => round)).toEqual(['2'])
      expect(rows[0]?.seconds).toBeGreaterThan(100)
    }, SOON)
  })

  it('FR-NOT-031 does not stand in line behind requests', async () => {
    const phone = await phoneOf(one)
    await reserveAt(one, phone)
    await alertFor(phone, 2)
    const { rows } = (await server.database.current.execute(sql`
      SELECT d.kind, j.name FROM notify.delivery d
      JOIN pgboss.job j ON j.data ->> 'alertId' = d.id::text
      WHERE d.kind <> 'TEST' ORDER BY d.kind`)) as { rows: { kind: string; name: string }[] }
    expect(rows.map(({ kind }) => kind)).toEqual(['REQUEST', 'RESERVATION'])
    expect(new Set(rows.map(({ name }) => name)).size).toBe(2)
  })

  it('FR-NOT-031 rings during a pause too', async () => {
    const phone = await phoneOf(one)
    const patient = new Patient(server)
    const requestId = await patient.ask(medicine)
    await alertFor(phone)
    await one.answer('available')
    await one.pause(30)
    await patient.reserve(requestId, one)
    expect(phone.read(await alertFor(phone, 2))).toMatchObject({ kind: 'reservation' })
  })
})

it('P-45 an alert for work is tried as often as the administrators say', async () => {
  const phone = await phoneOf(one)
  await new Patient(server).ask(medicine)
  await alertFor(phone)
  const { rows } = (await server.database.current.execute(sql`
    SELECT DISTINCT retry_limit AS tries FROM pgboss.job
    WHERE name = 'alert-delivery' AND data ->> 'alertId' = ${(await stored(phone))[0]?.id}`)) as {
    rows: { tries: number }[]
  }
  expect(rows).toEqual([{ tries: 5 }])
})

it('an alert is about exactly one thing', async () => {
  await phoneOf(one)
  const wrong = server.database.current.execute(sql`
    INSERT INTO notify.delivery (target_id, kind, created_at, expires_at)
    SELECT id, 'REQUEST', now(), now() + interval '1 hour' FROM notify.target`)
  await expect(wrong).rejects.toMatchObject({ cause: { constraint: 'delivery_about' } })
})
