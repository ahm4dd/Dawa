import { alertDevices, created, done } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { ConfirmAlertHandler } from '@/modules/notification/application/commands/confirm-alert.handler.js'
import { DeliverAlertHandler } from '@/modules/notification/application/commands/deliver-alert.handler.js'

import { Browser, firstAdministrator } from './browser.js'
import { PushService } from './push-service.js'
import { startServer } from './server.js'
import { Subscriber } from './subscriber.js'

import type { Taken } from './push-service.js'
import type { TestServer } from './server.js'
import type { AlertDevice } from '@dawa/contracts'

const DEVICES = '/v1/alerts/devices'
const ANDROID =
  'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36'

/** A job can wait 2 seconds until the queue looks again, so the usual second is too short. */
const SOON = { timeout: 5000, interval: 20 }

let server: TestServer
let service: PushService
let owner: Browser
let assistant: Browser
let serverKey = ''

beforeAll(async () => {
  service = await PushService.start()
  server = await startServer(undefined, undefined, {
    port: 4000,
    trustedProxies: 1,
    pushTestService: service.url,
  })
  const admin = await firstAdministrator(server)
  const { rows } = (await server.database.current.execute(
    sql`SELECT id FROM pharmacy.pharmacy ORDER BY number LIMIT 1`,
  )) as { rows: { id: string }[] }
  const pharmacyId = rows[0]?.id ?? ''
  const join = async (role: 'owner' | 'assistant', agent?: string): Promise<Browser> => {
    const { code } = await admin.invite({ kind: 'staff', name: role, role, pharmacyId })
    return new Browser(server, agent ? { 'user-agent': agent } : {}).join(code)
  }
  owner = await join('owner', ANDROID)
  assistant = await join('assistant')
  serverKey = (await owner.get(DEVICES, alertDevices)).serverKey ?? ''
})
const endAllTests = async (): Promise<unknown> =>
  server.database.current.execute(
    sql`UPDATE notify.delivery SET created_at = now() - interval '1 hour',
      expires_at = now() - interval '1 second' WHERE confirmed_at IS NULL`,
  )

afterEach(async () => {
  for (const who of [owner, assistant]) {
    for (const { id } of await listed(who)) await who.post(`${DEVICES}/${id}/remove`, done)
  }
})
afterAll(async () => {
  await server.stop()
  await service.stop()
})

const add = async (who: Browser, phone = new Subscriber(service)): Promise<Subscriber> => {
  await who.post(DEVICES, created, phone.details(serverKey))
  return phone
}
/** The newest alert that the push service has for this phone. */
const alertFor = async ({ path }: Subscriber, count = 1): Promise<Taken> =>
  vi.waitFor(() => {
    const all = service.at(path)
    expect(all).toHaveLength(count)
    return all.at(-1) as Taken
  }, SOON)
const tokenOf = (phone: Subscriber, alert: Taken): string =>
  (phone.read(alert) as { token: string }).token
const listed = async (who: Browser): Promise<AlertDevice[]> =>
  (await who.get(DEVICES, alertDevices)).devices
const newest = async (who: Browser): Promise<AlertDevice | undefined> => (await listed(who))[0]
/** As the phone does it: without a cookie. */
const sendReceipt = async (token: string): Promise<Response> =>
  new Browser(server).send('/v1/alerts/receipts', { token })
const codeOf = async (response: Response): Promise<string> =>
  ((await response.json()) as { code: string }).code

describe('FR-NOT-014 a person switches on alerts on a device', () => {
  it('gets a test alert at once, and sees that it has arrived', async () => {
    const phone = await add(owner)
    const before = await newest(owner)
    expect(before).toMatchObject({ device: 'Chrome, Android', works: true, lastArrivedAt: null })
    const alert = await alertFor(phone)
    const token = tokenOf(phone, alert)
    expect(phone.read(alert)).toEqual({ kind: 'test', token: expect.any(String) as string })
    await vi.waitFor(async () => expect((await newest(owner))?.test).toBe('waiting'), SOON)

    const answer = await sendReceipt(token)
    expect(done.parse(await answer.json())).toEqual({ done: true })
    const after = await newest(owner)
    expect(after).toMatchObject({ test: 'arrived', works: true })
    expect(after?.lastArrivedAt).not.toBeNull()
  })

  it('INV-20 the push service sees no text, and no address of a person', async () => {
    const phone = await add(owner)
    const { headers, body } = await alertFor(phone)
    expect(headers).toMatchObject({ 'content-encoding': 'aes128gcm', 'urgency': 'high' })
    expect(Number(headers['ttl'])).toBeGreaterThan(100)
    expect(Number(headers['ttl'])).toBeLessThanOrEqual(120)
    const claims = /t=[^.]+\.([^.]+)\./u.exec(headers.authorization ?? '')?.[1] ?? ''
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toMatchObject({
      aud: service.url,
      sub: 'https://dawa.example',
    })
    expect(body.toString('latin1')).not.toContain('test')
  })

  it('a second test takes the place of the first one', async () => {
    const phone = await add(owner)
    const first = tokenOf(phone, await alertFor(phone))
    const id = (await newest(owner))?.id ?? ''
    await owner.post(`${DEVICES}/${id}/test`, done)
    const second = tokenOf(phone, await alertFor(phone, 2))
    await sendReceipt(first)
    expect((await newest(owner))?.test).toBe('waiting')
    await sendReceipt(second)
    expect((await newest(owner))?.test).toBe('arrived')
  })

  it('adding the same browser again only takes its new keys', async () => {
    const phone = await add(assistant)
    await add(assistant, phone)
    expect(await listed(assistant)).toHaveLength(1)
  })

  it('CR-37 a browser belongs to the person who used it last', async () => {
    const phone = await add(owner)
    const mark = (await newest(owner))?.mark
    await add(assistant, phone)
    expect((await listed(owner)).map((each) => each.mark)).not.toContain(mark)
    expect((await newest(assistant))?.mark).toBe(mark)
  })

  it('refuses the eleventh device, and still takes one that is there', async () => {
    const last = await add(assistant)
    for (let each = 1; each < 10; each += 1) await add(assistant)
    const phone = new Subscriber(service)
    const refused = await assistant.send(DEVICES, phone.details(serverKey))
    expect([refused.status, await codeOf(refused)]).toEqual([409, 'too-many-devices'])
    expect((await assistant.send(DEVICES, last.details(serverKey))).status).toBe(201)
    expect(await listed(assistant)).toHaveLength(10)
  })

  it('T-26 refuses an address that is not that of a push service', async () => {
    const details = new Subscriber({ url: 'https://push.example' }).details(serverKey)
    const refused = await owner.send(DEVICES, details)
    expect([refused.status, await codeOf(refused)]).toEqual([400, 'push-unknown'])
  })

  it('refuses a browser that was subscribed with other keys', async () => {
    const details = new Subscriber(service).details(`${serverKey.slice(0, -2)}AA`)
    const refused = await owner.send(DEVICES, details)
    expect([refused.status, await codeOf(refused)]).toEqual([409, 'wrong-state'])
  })
})

describe('FR-NOT-014 how a test ends', () => {
  it('a failed one is over with its time, so nobody goes on waiting for it', async () => {
    const phone = new Subscriber(service)
    service.answers.set(phone.path, 410)
    await add(owner, phone)
    await vi.waitFor(async () => expect((await newest(owner))?.test).toBe('failed'), SOON)
    await endAllTests()
    expect(await newest(owner)).toMatchObject({ works: false, test: 'silent' })
  })

  it('a device that knows other keys of the server has to be switched on again', async () => {
    await add(owner)
    await server.database.current.execute(sql`UPDATE notify.target SET server_key = 'old'`)
    expect((await newest(owner))?.works).toBe(false)
  })
})

describe('a device of somebody else', () => {
  it('can be neither tested nor removed', async () => {
    const phone = await add(owner)
    await alertFor(phone)
    const id = (await newest(owner))?.id ?? ''
    for (const step of ['test', 'remove']) {
      const refused = await assistant.send(`${DEVICES}/${id}/${step}`)
      expect([step, refused.status]).toEqual([step, 404])
    }
    expect((await newest(owner))?.id).toBe(id)
    expect(service.at(phone.path)).toHaveLength(1)
  })
})

describe('FR-NOT-015 a receipt', () => {
  it('counts once, and a wrong or late one gets the same answer', async () => {
    const phone = await add(owner)
    const token = tokenOf(phone, await alertFor(phone))
    const wrong = await sendReceipt('A'.repeat(43))
    const wrongText = await wrong.text()
    await endAllTests()
    const late = await sendReceipt(token)
    expect([late.status, await late.text()]).toEqual([200, '{"done":true}'])
    expect([wrong.status, wrongText]).toEqual([200, '{"done":true}'])
    expect(await newest(owner)).toMatchObject({ test: 'silent', lastArrivedAt: null })
  })

  it('is stored only as a hash', async () => {
    const phone = await add(owner)
    const token = tokenOf(phone, await alertFor(phone))
    const { rows } = (await server.database.current.execute(
      sql`SELECT d::text AS stored FROM notify.delivery d
        UNION ALL SELECT j.data::text FROM pgboss.job j`,
    )) as { rows: { stored: string }[] }
    expect(rows.length).toBeGreaterThan(1)
    expect(rows.map(({ stored }) => stored).join(' ')).not.toContain(token)
  })

  it('one that comes twice at the same moment is no problem', async () => {
    const phone = await add(owner)
    const token = tokenOf(phone, await alertFor(phone))
    const confirm = server.app.get(ConfirmAlertHandler, { strict: false })
    await Promise.all([confirm.execute(token), confirm.execute(token)])
    expect((await newest(owner))?.test).toBe('arrived')
  })
})

describe('FR-NOT-013 when the push service does not take it', () => {
  it.each([404, 410])('%i: the device counts as broken until it comes again', async (status) => {
    const phone = new Subscriber(service)
    service.answers.set(phone.path, status)
    await add(owner, phone)
    await vi.waitFor(
      async () => expect(await newest(owner)).toMatchObject({ works: false, test: 'failed' }),
      SOON,
    )
    service.answers.delete(phone.path)
    await add(owner, phone)
    expect(await newest(owner)).toMatchObject({ works: true, test: 'waiting' })
  })

  it.each([
    [500, '500'],
    [302, 'not reached'],
  ])('%i: it is written down, and tried again', async (status, failure) => {
    const phone = new Subscriber(service)
    service.answers.set(phone.path, status)
    await add(owner, phone)
    await vi.waitFor(
      async () => expect(await newest(owner)).toMatchObject({ works: true, test: 'failed' }),
      SOON,
    )
    const { rows } = (await server.database.current.execute(
      sql`SELECT d.id, d.failure FROM notify.delivery d JOIN notify.target t ON t.id = d.target_id
        WHERE t.endpoint = ${service.url + phone.path}`,
    )) as { rows: { id: string; failure: string }[] }
    expect(rows[0]?.failure).toBe(failure)
    service.answers.delete(phone.path)
    // What the queue does after a few seconds.
    const deliver = server.app.get(DeliverAlertHandler, { strict: false })
    await deliver.execute(rows[0]?.id ?? '')
    expect((await newest(owner))?.test).toBe('waiting')
    // And once more, as after a crash: it has gone out already.
    const count = service.at(phone.path).length
    await deliver.execute(rows[0]?.id ?? '')
    expect(service.at(phone.path)).toHaveLength(count)
    expect(service.at('/elsewhere')).toEqual([])
  })
})

it('in production nobody can switch on alerts before the addresses are encrypted', async () => {
  const { Settings } = await import('@/app/config/settings.js')
  const values = { host: '', port: 1, databaseUrl: undefined, dataDir: undefined }
  expect(new Settings({ ...values, production: true }).sendsAlerts).toBe(false)
  expect(new Settings(values).sendsAlerts).toBe(true)
})
