import { setTimeout } from 'node:timers/promises'

import { auditRecord } from '@dawa/database/audit'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { readCommand, runCommand, servicesOf } from '@/cli/pharmacy-command.js'
import { DemoData } from '@/modules/demo/application/ports/demo-data.js'
import { ChangeHoursHandler, PharmacyDirectory } from '@/modules/pharmacy/index.js'

import { asking, Patient, refusal, sampleData } from './people.js'
import { bySystem, openStream, resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { HoursChange } from '@/modules/pharmacy/index.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7]
const CLOSED: HoursChange = { weekdays: EVERY_DAY, hours: [] }
const ALWAYS: HoursChange = {
  weekdays: EVERY_DAY,
  hours: [{ opensAt: '00:00', closesAt: '00:00' }],
}
const ADMINISTRATOR = 'Demo administrator'

let server: TestServer
let medicine: Medicine
let pharmacies: Pharmacy[]
let one: Pharmacy
let two: Pharmacy
let patient: Patient
let hours: ChangeHoursHandler

beforeAll(async () => {
  server = await startServer()
  const sample = await sampleData(server)
  medicine = sample.medicines[0] as Medicine
  ;({ pharmacies } = sample)
  ;[one, two] = sample.pharmacies
  hours = server.app.get(ChangeHoursHandler)
})
beforeEach(async () => {
  vi.restoreAllMocks()
  // This also opens every sample day and night again.
  await resetDemo(server.url)
  patient = new Patient(server)
})
afterAll(async () => server.stop())

const rowsOf = async (statement: SQL): Promise<Record<string, unknown>[]> =>
  ((await server.database.current.execute(statement)) as unknown as { rows: never[] }).rows

const change = async ({ number }: Pharmacy, wanted: HoursChange) =>
  hours.execute(ADMINISTRATOR, number, wanted, { store: true })

const command = async (...args: string[]): Promise<string> => {
  return (await runCommand(servicesOf(server.app), readCommand(args))).join('\n')
}

const askAll = async () => patient.send('/v1/requests', asking(medicine))
const reserveAt = async (requestId: string, pharmacy: Pharmacy) =>
  patient.tryToReserve(requestId, pharmacy)

/** `weekday|day|kind from-until`: 1 is Monday. 2027-03-19 is a Friday. */
const fill = async (...rows: string[]): Promise<void> =>
  bySystem(server, async () => {
    const db = server.database.current
    await db.execute(sql`DELETE FROM pharmacy.opening_interval WHERE pharmacy_id = ${one.id}`)
    for (const row of rows) {
      const [when = '', kind, times] = row.split(' ')
      const [from = null, until = null] = times?.split('-') ?? []
      await db.execute(
        kind === 'weekly'
          ? sql`INSERT INTO pharmacy.opening_interval (pharmacy_id, weekday, opens_at, closes_at)
              VALUES (${one.id}, ${Number(when)}, ${from}, ${until})`
          : sql`INSERT INTO pharmacy.schedule_exception (pharmacy_id, day, kind, opens_at, closes_at)
              VALUES (${one.id}, ${when}, ${kind}, ${from}, ${until})`,
      )
    }
  })

const isOpen = async (at: string): Promise<unknown> =>
  (await rowsOf(sql`SELECT pharmacy.is_open(${one.id}, ${`${at}+03`}::timestamptz) AS open`))[0]?.[
    'open'
  ]

describe('INV-22 SAD §16.3 the calendar, at exact minutes in Baghdad', () => {
  const cases: [string, string[], Record<string, boolean>][] = [
    [
      'two periods in one day',
      ['5 weekly 08:00-13:00', '5 weekly 16:00-22:00'],
      {
        '2027-03-19 07:59': false,
        '2027-03-19 08:00': true,
        '2027-03-19 12:59:59': true,
        '2027-03-19 13:00': false,
        '2027-03-19 16:00': true,
        '2027-03-19 22:00': false,
        '2027-03-20 09:00': false,
      },
    ],
    [
      'a period over midnight belongs to the day on which it starts',
      ['5 weekly 16:00-02:00'],
      {
        '2027-03-19 01:00': false,
        '2027-03-19 23:59:59': true,
        '2027-03-20 00:00': true,
        '2027-03-20 01:59:59': true,
        '2027-03-20 02:00': false,
        '2027-03-20 16:00': false,
      },
    ],
    [
      '24 hours',
      ['5 weekly 00:00-00:00'],
      {
        '2027-03-18 23:59:59': false,
        '2027-03-19 00:00': true,
        '2027-03-19 23:59:59': true,
        '2027-03-20 00:00': false,
      },
    ],
    [
      'FR-PHA-016 a holiday, after a shift that began the evening before',
      ['4 weekly 20:00-04:00', '5 weekly 08:00-22:00', '2027-03-19 CLOSED'],
      {
        '2027-03-19 03:59': true,
        '2027-03-19 04:00': false,
        '2027-03-19 12:00': false,
        '2027-03-26 12:00': true,
      },
    ],
    [
      'FR-PHA-016 other hours on one date take the place of the usual ones',
      ['5 weekly 08:00-22:00', '2027-03-19 SPECIAL 10:00-12:00', '2027-03-19 SPECIAL 14:00-15:00'],
      {
        '2027-03-19 09:00': false,
        '2027-03-19 11:00': true,
        '2027-03-19 13:00': false,
        '2027-03-19 14:30': true,
        '2027-03-19 20:00': false,
        '2027-03-26 09:00': true,
      },
    ],
    [
      'FR-PHA-017 night duty on a holiday',
      ['5 weekly 08:00-22:00', '2027-03-19 CLOSED', '2027-03-19 DUTY 22:00-08:00'],
      {
        '2027-03-19 21:59': false,
        '2027-03-19 22:00': true,
        '2027-03-20 07:59': true,
        '2027-03-20 08:00': false,
      },
    ],
    [
      'the last night of the year',
      ['5 weekly 22:00-06:00', '2027-12-31 DUTY 06:00-07:00'],
      {
        '2027-12-31 06:30': true,
        '2028-01-01 00:00': true,
        '2028-01-01 05:59': true,
        '2028-01-01 06:00': false,
      },
    ],
    ['no hours at all: never open', [], { '2027-03-19 12:00': false }],
  ]
  it.each(cases)('%s', async (_, rows, expected) => {
    await fill(...rows)
    const found: Record<string, unknown> = {}
    for (const at of Object.keys(expected)) found[at] = await isOpen(at)
    expect(found).toEqual(expected)
  })

  it('joins duty and usual hours into one period', async () => {
    await fill('5 weekly 08:00-22:00', '2027-03-19 DUTY 22:00-08:00')
    const [row] = await rowsOf(sql`
      SELECT count(*)::int AS periods, min(lower(p)) = '2027-03-19 08:00+03' AS "from",
        max(upper(p)) = '2027-03-20 08:00+03' AS "until"
      FROM unnest(pharmacy.open_times(
        ${one.id}, tstzrange('2027-03-17 00:00+03', '2027-03-22 00:00+03'))) AS p`)
    expect(row).toEqual({ periods: 1, from: true, until: true })
  })

  it.each([
    ['opening_interval_weekday_check', ['8 weekly 08:00-10:00']],
    ['schedule_exception_times_check', ['2027-03-19 CLOSED 08:00-10:00']],
    ['schedule_exception_times_check', ['2027-03-19 DUTY']],
    ['schedule_exception_kind_check', ['2027-03-19 PARTY 08:00-10:00']],
    ['opening_interval_once', ['5 weekly 08:00-10:00', '5 weekly 08:00-11:00']],
    ['schedule_exception_once', ['2027-03-19 CLOSED', '2027-03-19 CLOSED']],
  ])('%s refuses %s', async (constraint, rows) => {
    await expect(fill(...rows)).rejects.toMatchObject({ cause: { constraint } })
  })
})

describe('INV-01 INV-28 only open pharmacies are asked', () => {
  it('leaves out who is closed', async () => {
    await change(one, CLOSED)
    await patient.ask(medicine)
    expect(await patient.requests()).toMatchObject([{ progress: { asked: 2 } }])
    expect(await one.board()).toEqual([])
    expect(await two.board()).toHaveLength(1)
  })

  it('refuses the request when all of them are closed', async () => {
    for (const pharmacy of pharmacies) await change(pharmacy, CLOSED)
    expect(await refusal(askAll())).toEqual({ status: 409, code: 'no-pharmacy-available' })
    expect(await patient.requests()).toEqual([])
  })

  it('INV-01 the database refuses it even if the application forgets', async () => {
    const all = await server.app.get(PharmacyDirectory).listAskable(new Date())
    await change(one, CLOSED)
    vi.spyOn(server.app.get(PharmacyDirectory), 'listAskable').mockResolvedValue(all)
    expect(await refusal(askAll())).toEqual({ status: 409, code: 'no-pharmacy-available' })
    expect(await two.board()).toEqual([])
  })
})

describe('FR-RSP-025 the offer of a pharmacy that has closed', () => {
  it('stays visible with its next opening, and can be reserved again when it opens', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await change(one, CLOSED)
    expect(await patient.requests()).toMatchObject([
      { offers: [{ pharmacy: { id: one.id, openings: [] } }] },
    ])
    expect(await refusal(reserveAt(requestId, one))).toEqual({
      status: 409,
      code: 'pharmacy-closed',
    })
    await change(one, ALWAYS)
    expect((await reserveAt(requestId, one)).status).toBe(201)
  })

  it('INV-11 a closed pharmacy that was never shown does not say that it has it', async () => {
    const requestId = await patient.ask(medicine)
    const body = await patient.reserveBody(requestId, one)
    await one.answer('available')
    await change(one, CLOSED)
    expect(await refusal(patient.send('/v1/reservations', body))).toEqual({
      status: 409,
      code: 'not-offered',
    })
  })

  it('the database refuses it even if the application forgets', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    await change(one, CLOSED)
    vi.spyOn(server.app.get(PharmacyDirectory), 'isOpen').mockResolvedValue(true)
    expect(await refusal(reserveAt(requestId, one))).toEqual({
      status: 409,
      code: 'pharmacy-closed',
    })
    expect(await patient.reservations()).toEqual([])
  })

  it('SRS §7.3.3 what has begun goes on after closing time', async () => {
    const requestId = await patient.ask(medicine)
    await change(one, CLOSED)
    await one.answer('available')
    await change(one, ALWAYS)
    const id = await patient.reserve(requestId, one)
    await change(one, CLOSED)
    await one.setAside(id)
    const [reservation] = await patient.reservations()
    expect(reservation).toMatchObject({ state: 'confirmed', pharmacy: { openings: [] } })
    await one.collect(id, reservation?.pickupCode ?? '')
    expect(await patient.reservations()).toMatchObject([{ state: 'collected' }])
  })

  it('is news for whoever sees the offer and for the pharmacy', async () => {
    await patient.ask(medicine)
    await one.answer('available')
    const streams = [
      await openStream(`${server.url}/v1/demo/streams?as=patient:${patient.id}`),
      await openStream(`${server.url}/v1/demo/streams?as=pharmacy:1`),
    ]
    await change(one, CLOSED)
    for (const stream of streams) {
      expect(await stream.next()).toBe('changed')
      stream.close()
    }
  })
})

describe('FR-PHA-015 changing the hours', () => {
  it('tells when it opens next, as moments and not as rules', async () => {
    await change(one, CLOSED)
    await bySystem(server, async () =>
      server.database.current.execute(sql`
        INSERT INTO pharmacy.schedule_exception (pharmacy_id, day, kind, opens_at, closes_at)
        VALUES (${one.id}, pharmacy.today() + 2, 'SPECIAL', '16:00', '02:00')`),
    )
    const [row] = await rowsOf(sql`SELECT
      ((pharmacy.today() + 2 + time '16:00') AT TIME ZONE 'Asia/Baghdad')::text AS start`)
    const from = new Date(String(row?.['start']))
    const until = new Date(from.getTime() + 10 * 3_600_000)
    expect((await one.profile()).openings).toEqual([
      { from: from.toISOString(), until: until.toISOString() },
    ])
  })

  it('INV-14 records only what differs, with the administrator who is named', async () => {
    const count = async (): Promise<number> => server.database.current.$count(auditRecord)
    const before = await count()
    expect(await change(one, ALWAYS)).toMatchObject({ changed: false, isOpen: true })
    expect(await count()).toBe(before)
    const friday = { weekdays: [5], hours: [{ opensAt: '14:00', closesAt: '20:00' }] }
    expect(await change(one, friday)).toMatchObject({ changed: true })
    const records = await server.database.current
      .select()
      .from(auditRecord)
      .orderBy(sql`${auditRecord.seq} DESC`)
      .limit((await count()) - before)
    const [named] = await rowsOf(sql`
      SELECT a.name FROM pharmacy.pharmacy p JOIN identity.account a ON a.id = p.hours_changed_by
      WHERE p.id = ${one.id}`)
    expect(named).toEqual({ name: ADMINISTRATOR })
    expect(records).toMatchObject([
      { entityId: one.id, actorType: 'operator', after: { hours_changed_at: expect.any(String) } },
      { actorType: 'operator', after: { weekday: 5, opens_at: '14:00:00' } },
      { actorType: 'operator', before: { weekday: 5, opens_at: '00:00:00' } },
    ])
  })

  it('FR-AUD-002 names the administrator also when the same one changes them again', async () => {
    const [account] = await rowsOf(
      sql`SELECT id FROM identity.account WHERE name = ${ADMINISTRATOR}`,
    )
    for (const wanted of [CLOSED, ALWAYS]) {
      await change(one, wanted)
      const [record] = await server.database.current
        .select()
        .from(auditRecord)
        .where(sql`${auditRecord.entityId} = ${one.id}`)
        .orderBy(sql`${auditRecord.seq} DESC`)
        .limit(1)
      expect(record?.after).toEqual({
        hours_changed_at: expect.any(String),
        hours_changed_by: account?.['id'],
      })
    }
  })

  it('refuses unknown people, unknown pharmacies, and hours that make no sense', async () => {
    const overlap = [
      { opensAt: '08:00', closesAt: '13:00' },
      { opensAt: '12:00', closesAt: '15:00' },
    ]
    const store = { store: true }
    await expect(hours.execute('Nobody', 1, CLOSED, store)).rejects.toThrow('0 administrators')
    await expect(hours.execute(ADMINISTRATOR, 99, CLOSED, store)).rejects.toMatchObject({
      code: 'not-found',
    })
    for (const wrong of [
      { weekdays: [1], hours: overlap },
      { day: '2020-01-01', hours: [] },
      { day: '2099-01-01', hours: [] },
    ]) {
      await expect(change(one, wrong)).rejects.toMatchObject({ code: 'wrong-hours' })
    }
  })

  it('a restart of the demo keeps them, and a reset gives the first ones back', async () => {
    await change(one, CLOSED)
    await bySystem(server, async () => server.app.get(DemoData).addSamples())
    expect(await one.profile()).toMatchObject({ openings: [] })
    await resetDemo(server.url)
    expect(await one.profile()).toMatchObject({ openings: [{ from: null, until: null }] })
  })
})

describe('the command pnpm pharmacy hours', () => {
  const as = ['--as', ADMINISTRATOR]

  it('shows, tries and stores', async () => {
    expect(await command('hours', '1')).toContain('sat         00:00 for 24 hours')
    const friday = ['hours', '1', ...as, '--weekdays', 'fri', '--open', '08:00-13:00,16:00-02:00']
    const text = 'fri         08:00 to 13:00 and 16:00 to 02:00 the next day'
    const tried = await command(...friday)
    expect(tried).toContain(text)
    expect(tried).toContain('Nothing was changed')
    expect(await command('hours', '1')).not.toContain(text)
    expect(await command(...friday, '--yes')).toContain('Done')
    expect(await command('hours', '1')).toContain(text)
    expect(await command(...friday, '--yes')).toContain('so already')
  })

  it('FR-PHA-016 FR-PHA-017 sets one date, and leaves alone what is not named', async () => {
    const [{ day } = {}] = await rowsOf(sql`SELECT (pharmacy.today() + 30)::text AS day`)
    const set = async (...args: string[]) =>
      command('hours', '1', ...as, '--day', String(day), ...args, '--yes')
    expect(await set('--duty', '22:00-08:00')).toContain(
      `${String(day)}  as usual, and on duty 22:00 to 08:00 the next day`,
    )
    expect(await set('--open', 'closed')).toContain(`${String(day)}  closed, and on duty 22:00`)
    expect(await set('--duty', 'none')).toContain(`${String(day)}  closed\n`)
    expect(await set('--open', '10:00-12:00')).toContain(`${String(day)}  10:00 to 12:00\n`)
    expect(await set('--open', 'usual')).not.toContain(String(day))
  })

  it('says what is wrong with a time', () => {
    const typed = ['hours', '1', ...as, '--weekdays', 'all', '--open', '8-13']
    expect(() => readCommand(typed)).toThrow('"8-13" is not a period like 08:00-22:00')
  })

  it.each([
    ['--yes without a change', [...as, '--yes']],
    ['no name', ['--weekdays', 'all', '--open', 'closed']],
    ['hours without a day', [...as, '--open', 'closed']],
    ['a day without hours', [...as, '--day', '2027-03-21']],
    [
      'both a date and weekdays',
      [...as, '--weekdays', 'fri', '--day', '2027-03-21', '--open', 'closed'],
    ],
    ['duty on weekdays', [...as, '--weekdays', 'fri', '--open', 'closed', '--duty', '22:00-08:00']],
    ['usual on weekdays', [...as, '--weekdays', 'fri', '--open', 'usual']],
    ['an unknown weekday', [...as, '--weekdays', 'friday', '--open', 'closed']],
    ['a time that does not exist', [...as, '--weekdays', 'fri', '--open', '08:00-24:00']],
    ['one time only', [...as, '--weekdays', 'fri', '--open', '08:00']],
    ['a date that does not exist', [...as, '--day', '2027-02-30', '--open', 'closed']],
  ])('refuses %s', (_, args) => {
    expect(() => readCommand(['hours', '1', ...args])).toThrow('Usage: pnpm pharmacy')
  })
})

// The embedded database has one connection, so nobody can wait there for somebody else.
describe.runIf(process.env['TEST_DATABASE_URL'])('closing while others ask and reserve', () => {
  it('waits for whoever is asking, and whoever comes later sees that it is closed', async () => {
    const order: string[] = []
    const { promise: isAsked, resolve: finish } = Promise.withResolvers<undefined>()
    const question = server.database.transaction(async () => {
      await server.app.get(PharmacyDirectory).listAskable(new Date())
      await isAsked
      order.push('asked')
    })
    await setTimeout(100)
    const closing = change(one, CLOSED).then(() => order.push('closed'))
    await setTimeout(200)
    expect(order).toEqual([])
    finish(undefined)
    await Promise.all([question, closing])
    expect(order).toEqual(['asked', 'closed'])
  })

  it('sees the new hours after it has waited for them', async () => {
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    const { promise: isWritten, resolve: finish } = Promise.withResolvers<undefined>()
    const closing = bySystem(server, async () => {
      await server.database.current.execute(
        sql`DELETE FROM pharmacy.opening_interval WHERE pharmacy_id = ${one.id}`,
      )
      await isWritten
    })
    await setTimeout(100)
    const [asked, reserved] = [new Patient(server).ask(medicine), reserveAt(requestId, one)]
    await setTimeout(200)
    finish(undefined)
    await Promise.all([closing, asked])
    expect(await refusal(reserved)).toEqual({ status: 409, code: 'pharmacy-closed' })
    expect(await one.board()).toHaveLength(1)
    expect(await two.board()).toHaveLength(2)
  })
})
