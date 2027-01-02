import { randomUUID } from 'node:crypto'

import { alertDevices, alertOverview, created, pharmacyAlerts } from '@dawa/contracts'
import { ModuleRef } from '@nestjs/core'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { CheckAlertsHandler } from '@/modules/notification/application/commands/check-alerts.handler.js'
import { DeliverAlertHandler } from '@/modules/notification/application/commands/deliver-alert.handler.js'
import { NotificationModule } from '@/modules/notification/index.js'
import { PharmacyAlerts } from '@/modules/pharmacy/index.js'

import { asAdministrator, refusal, sampleData } from './people.js'
import { PushService } from './push-service.js'
import { bySystem, startServer } from './server.js'
import { Subscriber } from './subscriber.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { AlertDevice, AlertOverview, PharmacyAlertState } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

const DEVICES = '/v1/alerts/devices'
const SOON = { timeout: 5000, interval: 20 }
const HOUR_MS = 3_600_000

interface StoredCheck {
  readonly id: string
  readonly isSent: boolean
  readonly failure: string | null
  readonly dueMs: number
  readonly untilMs: number
}

let server: TestServer
let service: PushService
let one: Pharmacy
let two: Pharmacy

const run = async (statement: SQL): Promise<unknown[]> => {
  const { rows } = (await bySystem(server, async () =>
    server.database.current.execute(statement),
  )) as { rows: unknown[] }
  return rows
}
/** What the clock does. By a new one, as on a second server or after a start: it remembers nothing. */
const check = async (): Promise<void> => {
  const module = server.app.select(NotificationModule).get(ModuleRef, { strict: true })
  const handler = await module.create(CheckAlertsHandler)
  await handler.execute()
}
const openings = async () => server.app.get(PharmacyAlerts, { strict: false }).listOpen()

const close = async (): Promise<unknown> => run(sql`DELETE FROM pharmacy.opening_interval`)
/** It has been open for so long, and is open for so many hours in all, at most 24. */
const openFor = async ({ id }: Pharmacy, minutes: number, hours = 6): Promise<unknown> =>
  run(sql`INSERT INTO pharmacy.opening_interval (pharmacy_id, weekday, opens_at, closes_at)
    SELECT ${id}, extract(isodow FROM at), at::time, (at + make_interval(hours => ${hours}))::time
    FROM (SELECT date_trunc('minute', now() AT TIME ZONE 'Asia/Baghdad')
      - make_interval(mins => ${minutes}) AS at) AS opening`)

const devicesOf = async (pharmacy: Pharmacy) =>
  alertDevices.parse(JSON.parse(await pharmacy.read(DEVICES)))
/** A phone whose test has arrived, and that was added days ago. */
async function phoneOf(pharmacy: Pharmacy): Promise<Subscriber> {
  const phone = new Subscriber(service)
  const { serverKey } = await devicesOf(pharmacy)
  created.parse(await (await pharmacy.send(DEVICES, phone.details(serverKey ?? ''))).json())
  await vi.waitFor(() => expect(service.at(phone.path)).toHaveLength(1), SOON)
  service.taken.length = 0
  await run(sql`UPDATE notify.target SET created_at = now() - interval '5 days'`)
  return phone
}
const checksOf = async ({ path }: Subscriber): Promise<StoredCheck[]> =>
  (await run(sql`SELECT d.id, d.sent_at IS NOT NULL AS "isSent", d.failure,
      extract(epoch FROM d.due_at)::float8 * 1000 AS "dueMs",
      extract(epoch FROM d.expires_at)::float8 * 1000 AS "untilMs"
    FROM notify.delivery d JOIN notify.target t ON t.id = d.target_id
    WHERE d.kind = 'CHECK' AND t.endpoint = ${service.url + path}
    ORDER BY d.due_at`)) as StoredCheck[]
const confirmedAgo = async (age: string): Promise<unknown> =>
  run(sql`UPDATE notify.target SET last_confirmed_at = now() - ${age}::interval`)
const reachOf = async (pharmacy: Pharmacy): Promise<PharmacyAlertState['reach']> =>
  pharmacyAlerts.parse(JSON.parse(await pharmacy.read(`${pharmacy.path}/alerts`))).reach
const overview = async (): Promise<AlertOverview> =>
  alertOverview.parse(
    await (await fetch(`${server.url}/v1/overview/alerts`, asAdministrator)).json(),
  )
const unreached = async (): Promise<number[]> => (await overview()).unreachedPharmacies

beforeAll(async () => {
  service = await PushService.start()
  server = await startServer(undefined, undefined, { demo: true, pushTestService: service.url })
  ;[one, two] = (await sampleData(server)).pharmacies
})
beforeEach(async () => {
  await run(sql`DELETE FROM notify.target`)
  // All of them, so that each test opens only what it needs.
  await close()
  service.taken.length = 0
  service.answers.clear()
})
afterAll(async () => {
  await server.stop()
  await service.stop()
})

describe('since when a pharmacy is open', () => {
  it('is its opening, until it closes', async () => {
    await openFor(one, 30)
    const all = await openings()
    expect(all).toMatchObject([{ id: one.id, number: one.number }])
    const since = all[0]?.since?.getTime() ?? 0
    expect(Date.now() - since).toBeGreaterThanOrEqual(30 * 60_000)
    expect(Date.now() - since).toBeLessThan(32 * 60_000)
    expect((all[0]?.until.getTime() ?? 0) - since).toBe(6 * HOUR_MS)
  })

  it('reaches over a night on duty, also when that is more than a day', async () => {
    await openFor(one, 90, 24)
    await openFor(one, 90 + 24 * 60, 24)
    const [found] = await openings()
    const since = found?.since?.getTime() ?? 0
    expect(Date.now() - since).toBeGreaterThanOrEqual(25.5 * HOUR_MS)
    expect((found?.until.getTime() ?? 0) - since).toBe(48 * HOUR_MS)
  })

  it('is unknown for one that never closes', async () => {
    await run(sql`INSERT INTO pharmacy.opening_interval (pharmacy_id, weekday, opens_at, closes_at)
      SELECT ${one.id}, day, '00:00', '00:00' FROM generate_series(1, 7) AS day`)
    expect(await openings()).toMatchObject([{ since: null }])
  })

  it('INV-21 leaves out one that does not take part', async () => {
    await openFor(two, 30)
    const setState = async (state: string, reason: string | null): Promise<unknown> =>
      run(sql`UPDATE pharmacy.pharmacy SET state = ${state}, state_reason = ${reason}
        WHERE id = ${two.id}`)
    await setState('SUSPENDED', 'OTHER')
    expect(await openings()).toEqual([])
    await setState('VERIFIED', null)
    expect(await openings()).toHaveLength(1)
  })
})

describe('FR-NOT-015 a check alert at each opening time', () => {
  it('INV-20 goes to each phone of the staff once, and says only which pharmacy', async () => {
    const phones = [
      { phone: await phoneOf(one), pharmacy: one.number },
      { phone: await phoneOf(one), pharmacy: one.number },
      { phone: await phoneOf(two), pharmacy: two.number },
    ]
    await openFor(one, 0)
    await openFor(two, 0)
    await check()
    await vi.waitFor(() => expect(service.taken).toHaveLength(3), SOON)
    await check()
    const token = expect.any(String) as string
    for (const { phone, pharmacy } of phones) {
      const alerts = service.at(phone.path).map((each) => phone.read(each))
      expect(alerts).toEqual([{ kind: 'check', pharmacy, token }])
      expect(await checksOf(phone)).toHaveLength(1)
    }
  })

  it('does not go to a phone that was added after the opening: it has had its test', async () => {
    const phone = await phoneOf(one)
    await openFor(one, 30)
    await run(sql`UPDATE notify.target SET created_at = now() - interval '10 minutes'`)
    await check()
    expect(await checksOf(phone)).toEqual([])
  })

  it('is worth something until the pharmacy closes, and not afterwards', async () => {
    const phone = await phoneOf(one)
    service.answers.set(phone.path, 500)
    await openFor(one, 30)
    const [opening] = await openings()
    await check()
    await vi.waitFor(async () => expect((await checksOf(phone))[0]?.failure).toBe('500'), SOON)
    const [stored] = await checksOf(phone)
    expect(stored?.dueMs).toBe(opening?.since?.getTime())
    expect(stored?.untilMs).toBe(opening?.until.getTime())

    await run(sql`UPDATE notify.delivery SET failed_at = NULL, failure = NULL`)
    await close()
    service.answers.clear()
    await server.app.get(DeliverAlertHandler, { strict: false }).execute(stored?.id ?? '')
    expect(await checksOf(phone)).toMatchObject([{ isSent: false, failure: 'not needed' }])
  })

  it('FR-ADM-008 is no work that arrived or failed', async () => {
    await phoneOf(one)
    await openFor(one, 30)
    await check()
    const counts = { arrived: 0, failed: 0, silent: 0 }
    await run(sql`UPDATE notify.delivery SET failed_at = now(), failure = '500', sent_at = NULL`)
    expect(await overview()).toMatchObject(counts)
    await run(sql`UPDATE notify.delivery
      SET failed_at = NULL, failure = NULL, sent_at = now(), confirmed_at = now()`)
    expect(await overview()).toMatchObject(counts)
  })

  it('the database allows one check for each time and device', async () => {
    await phoneOf(one)
    const insert = sql`INSERT INTO notify.delivery
        (target_id, kind, pharmacy_id, due_at, created_at, expires_at)
      SELECT id, 'CHECK', ${one.id}, '2027-01-09T06:00Z', now(), now() + interval '1 hour'
      FROM notify.target`
    await run(insert)
    await expect(run(insert)).rejects.toMatchObject({
      cause: { message: expect.stringContaining('delivery_of_check') as string },
    })
  })
})

describe('FR-PHA-037 no device of a pharmacy gets alerts', () => {
  it('its staff are told after P-61 hours, and so are administrators', async () => {
    await phoneOf(one)
    await openFor(one, 30)
    await confirmedAgo('23 hours 59 minutes')
    expect(await reachOf(one)).toBe('works')
    expect(await unreached()).toEqual([])
    await confirmedAgo('24 hours')
    expect(await reachOf(one)).toBe('silent')
    expect(await unreached()).toEqual([one.number])
  })

  it('the page of the devices says the same of each', async () => {
    await phoneOf(one)
    const isProven = async (): Promise<boolean[]> =>
      (await devicesOf(one)).devices.map((each: AlertDevice) => each.isProven)
    await confirmedAgo('23 hours 59 minutes')
    expect(await isProven()).toEqual([true])
    await confirmedAgo('24 hours')
    expect(await isProven()).toEqual([false])
  })

  it.each([
    ['is broken, whatever it has confirmed before', sql`broken_at = now()`],
    ['has the key of another server', sql`server_key = 'other'`],
    ['has never confirmed anything', sql`last_confirmed_at = NULL`],
  ])('a phone does not count that %s', async (_what, change) => {
    await phoneOf(one)
    await openFor(one, 30)
    await confirmedAgo('1 hour')
    expect(await reachOf(one)).toBe('works')
    await run(sql`UPDATE notify.target SET ${change}`)
    expect(await reachOf(one)).toBe('silent')
  })

  it('one phone that works is enough', async () => {
    const first = await phoneOf(one)
    await phoneOf(one)
    await openFor(one, 30)
    await confirmedAgo('3 days')
    await run(sql`UPDATE notify.target SET last_confirmed_at = now()
      WHERE endpoint = ${service.url + first.path}`)
    expect(await reachOf(one)).toBe('works')
  })

  it('FR-PHA-032 the phone of somebody who has left does not count', async () => {
    await phoneOf(one)
    await openFor(one, 30)
    // The owner stays, so a second person goes.
    const left = randomUUID()
    await run(sql`INSERT INTO identity.account (id, kind, name, is_demo)
      VALUES (${left}, 'staff', 'Somebody', true)`)
    await run(sql`INSERT INTO pharmacy.staff_membership (pharmacy_id, account_id, role)
      VALUES (${one.id}, ${left}, 'ASSISTANT')`)
    await run(sql`UPDATE notify.target SET account_id = ${left}`)
    await confirmedAgo('1 hour')
    expect(await reachOf(one)).toBe('works')
    await run(sql`UPDATE pharmacy.staff_membership SET ended_at = now() WHERE account_id = ${left}`)
    expect(await reachOf(one)).toBe('none')
  })

  it('the last device is taken away', async () => {
    await phoneOf(one)
    await openFor(one, 30)
    const [device] = (await devicesOf(one)).devices
    const removed = await one.send(`${DEVICES}/${device?.id}/remove`, {})
    expect(removed.status).toBe(200)
    expect(await reachOf(one)).toBe('none')
    expect(await unreached()).toEqual([one.number])
  })

  it('a check that was late, because the server was away, still has its ten minutes', async () => {
    const phone = await phoneOf(one)
    service.answers.set(phone.path, 500)
    await openFor(one, 60)
    await confirmedAgo('3 days')
    expect(await reachOf(one)).toBe('silent')
    await check()
    expect(await reachOf(one)).toBe('unknown')
    await run(sql`UPDATE notify.delivery SET created_at = created_at - interval '10 minutes'`)
    expect(await reachOf(one)).toBe('silent')
  })

  it('§5.13 nobody of another pharmacy learns it', async () => {
    const headers = { 'x-demo-as': `pharmacy:${two.number}` }
    const answer = fetch(`${server.url}${one.path}/alerts`, { headers })
    expect(await refusal(answer)).toEqual({ status: 403, code: 'forbidden' })
  })
})
