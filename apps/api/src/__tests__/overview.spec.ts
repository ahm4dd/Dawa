import { alertDevices, alertOverview, requestOverview } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { asAdministrator, memberOf, Patient, refusal, sampleData } from './people.js'
import { PushService } from './push-service.js'
import { bySystem, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { AlertOverview, Medicine, RequestOverview } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

const ROUTES = ['/v1/overview/requests', '/v1/overview/alerts'] as const

let server: TestServer
let service: PushService
let medicines: Medicine[]
let one: Pharmacy
let two: Pharmacy
let serverKey = ''

const run = async (statement: SQL): Promise<void> =>
  bySystem(server, async () => {
    await server.database.current.execute(statement)
  })
const read = async (path: string): Promise<unknown> =>
  (await fetch(server.url + path, asAdministrator)).json()
const requests = async (): Promise<RequestOverview> => requestOverview.parse(await read(ROUTES[0]))
const alerts = async (): Promise<AlertOverview> => alertOverview.parse(await read(ROUTES[1]))

beforeAll(async () => {
  service = await PushService.start()
  server = await startServer(undefined, undefined, { demo: true, pushTestService: service.url })
  const data = await sampleData(server)
  ;({ medicines } = data)
  ;[one, two] = data.pharmacies
  const devices = alertDevices.parse(JSON.parse(await one.read('/v1/alerts/devices')))
  serverKey = devices.serverKey ?? ''
})
beforeEach(async () => {
  await run(sql`DELETE FROM notify.target`)
  await run(sql`TRUNCATE discovery.request, reservation.reservation CASCADE`)
})
afterAll(async () => {
  await server.stop()
  await service.stop()
})

describe('FR-ADM-008 what happens to the requests now', () => {
  it('has nothing to count at first', async () => {
    expect(await requests()).toEqual({ open: 0, unanswered: 0, askedLastHour: 0 })
  })

  it('counts a request once, and each pharmacy that was asked', async () => {
    await new Patient(server).ask(medicines.slice(0, 2))
    await new Patient(server).ask(medicines[0] as Medicine)
    expect(await requests()).toEqual({ open: 2, unanswered: 2, askedLastHour: 6 })
    // A no is an answer as well.
    await two.answer('unavailable')
    expect(await requests()).toMatchObject({ open: 2, unanswered: 1 })
  })

  it('a request stays open while it is satisfied, and not after its end', async () => {
    const [reserving, closing, waiting] = [
      new Patient(server),
      new Patient(server),
      new Patient(server),
    ]
    const requestId = await reserving.ask(medicines[0] as Medicine)
    await one.answer('available')
    await reserving.reserve(requestId, one)
    expect(await requests()).toMatchObject({ open: 1, unanswered: 0 })

    await closing.close(await closing.ask(medicines[0] as Medicine))
    expect(await requests()).toMatchObject({ open: 1, unanswered: 0 })

    // Its time is over, and the clock has not come round yet.
    const late = await waiting.ask(medicines[0] as Medicine)
    expect(await requests()).toMatchObject({ open: 2, unanswered: 1 })
    await run(sql`UPDATE discovery.request
      SET submitted_at = submitted_at - interval '2 hours', expires_at = now() WHERE id = ${late}`)
    expect(await requests()).toMatchObject({ open: 1, unanswered: 0 })
  })

  it('the last hour ends after an hour', async () => {
    await new Patient(server).ask(medicines[0] as Medicine)
    await run(sql`UPDATE discovery.broadcast SET created_at = created_at - interval '59 minutes'`)
    expect(await requests()).toMatchObject({ askedLastHour: 3 })
    await run(sql`UPDATE discovery.broadcast SET created_at = created_at - interval '1 minute'`)
    expect(await requests()).toMatchObject({ open: 1, askedLastHour: 0 })
  })
})

const device = async (endpoint: string, key = serverKey, brokenAt: SQL = sql`NULL`) =>
  run(sql`INSERT INTO notify.target
    (account_id, endpoint, p256dh, auth, server_key, created_at, broken_at)
    VALUES (${memberOf(one)}, ${endpoint}, 'key', 'auth', ${key}, now(), ${brokenAt})`)
const when = (is: boolean): SQL => (is ? sql`now()` : sql`NULL`)

/** An alert about the one request that there is, unless `test`. Each on a device of its own. */
const alert = async (
  name: string,
  times: {
    age?: string
    sent?: boolean
    failed?: boolean
    confirmed?: boolean
    test?: boolean
    failure?: string
  },
): Promise<void> => {
  const {
    age = '1 hour',
    sent = false,
    failed = false,
    confirmed = false,
    test = false,
    failure = 'refused',
  } = times
  await device(name)
  await run(sql`
    INSERT INTO notify.delivery (target_id, kind, pharmacy_id, request_id, created_at, expires_at,
      sent_at, failed_at, failure, confirmed_at)
    SELECT t.id, ${test ? 'TEST' : 'REQUEST'}, ${test ? null : one.id}::uuid,
      CASE WHEN ${test} THEN NULL ELSE (SELECT id FROM discovery.request) END,
      now() - ${age}::interval, now() - ${age}::interval + interval '30 minutes',
      ${when(sent)}, ${when(failed)}, ${failed ? failure : null}, ${when(confirmed)}
    FROM notify.target t WHERE t.endpoint = ${name}`)
}

describe('FR-NOT-011 whether alerts arrive', () => {
  it('has nothing to count at first, and says that this server sends them', async () => {
    const nothing = { arrived: 0, failed: 0, silent: 0, brokenDevices: 0 }
    // The pharmacies of the demo never close, and nobody there has a device.
    expect(await alerts()).toEqual({ isOn: true, unreachedPharmacies: [1, 2, 3], ...nothing })
  })

  it('counts each alert once, by how it ended', async () => {
    await new Patient(server).ask(medicines[0] as Medicine)
    await alert('arrived', { sent: true, confirmed: true })
    // The service refused, and yet the device has shown it.
    await alert('arrived anyway', { failed: true, confirmed: true })
    await alert('failed', { failed: true })
    await alert('silent', { sent: true })
    await alert('can still arrive', { sent: true, age: '29 minutes' })
    // Somebody has answered before it was sent.
    await alert('not needed any more', { failed: true, failure: 'not needed' })
    await alert('nobody has tried', {})
    await alert('its turn comes', { age: '1 minute' })
    await alert('a test', { failed: true, test: true })
    expect(await alerts()).toMatchObject({ arrived: 2, failed: 2, silent: 1 })
  })

  it('the last day ends after 24 hours', async () => {
    await new Patient(server).ask(medicines[0] as Medicine)
    await alert('today', { failed: true, age: '23 hours 59 minutes' })
    await alert('yesterday', { failed: true, age: '24 hours' })
    expect(await alerts()).toMatchObject({ failed: 1 })
  })

  it('FR-NOT-014 counts the devices that nothing can reach', async () => {
    await device('works')
    await device('forgotten', serverKey, sql`now()`)
    await device('with the keys of another server', 'other')
    expect(await alerts()).toMatchObject({ brokenDevices: 2 })
  })
})

describe('§5.13 who sees it', () => {
  it.each(ROUTES)(
    'nobody of a pharmacy reads %s, although they see their own numbers',
    async (path) => {
      const headers = { 'x-demo-as': `pharmacy:${one.number}` }
      const answer = fetch(server.url + path, { headers })
      expect(await refusal(answer)).toEqual({ status: 403, code: 'forbidden' })
    },
  )
})
