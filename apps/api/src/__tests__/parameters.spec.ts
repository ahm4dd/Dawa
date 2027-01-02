import { readFile } from 'node:fs/promises'

import { parameter, parameterSet } from '@dawa/database/administration'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { explain, readCommand, runCommand } from '@/cli/parameter-command.js'
import { ParameterService } from '@/modules/administration/index.js'
import { PeopleService } from '@/modules/identity/index.js'
import { PARAMETER_IDS, Parameters } from '@/shared-kernel/parameters.js'

import { asking, Patient, refusal, sampleData } from './people.js'
import { resetDemo, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

let server: TestServer
let medicine: Medicine
let one: Pharmacy
let two: Pharmacy
let service: ParameterService
let administrator: string

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  medicine = medicines[0] as Medicine
  ;[one, two] = pharmacies
  service = server.app.get(ParameterService)
  const [admin] = await server.app.get(PeopleService).administrators()
  administrator = admin?.name ?? ''
})

/** Every test begins with the standard values, in a new version. */
beforeEach(async () => {
  await resetDemo(server.url)
  // P-03, P-22 and P-67 depend on each other. Lowering them in this order always fits together.
  for (const { id, value, standard } of await service.list()) {
    if (value !== standard) await set(id, standard)
  }
})
afterAll(async () => server.stop())

const set = async (id: string, value: number, store = true) =>
  service.change(administrator, { id, value, reason: 'A test' }, { store })
const values = async () => server.app.get(Parameters).current()
const rows = async <T>(query: ReturnType<typeof sql>): Promise<T[]> =>
  ((await server.database.current.execute(query)) as unknown as { rows: T[] }).rows
/** The text of the database, if it refuses. */
const refused = async (query: ReturnType<typeof sql>): Promise<string> => {
  try {
    await server.database.current.execute(query)
    return 'accepted'
  } catch (error) {
    return (error as { cause: Error }).cause.message
  }
}

const insertSet = (change: string, step = 1, reason = 'Migration 0000') => sql`
  INSERT INTO admin.parameter_set (version, "values", changes, reason)
  SELECT version + ${step}::int, "values" || ${change}::jsonb, '{}', ${reason}
  FROM admin.parameter_set ORDER BY version DESC LIMIT 1`

const minutes = async (id: string) =>
  (
    await rows<{ confirm: number; hold: number | null }>(sql`
      SELECT extract(epoch FROM confirm_by - created_at)::float / 60 AS confirm,
             extract(epoch FROM expires_at - confirmed_at)::float / 60 AS hold
      FROM reservation.reservation WHERE id = ${id}`)
  )[0]

const reserve = async () => {
  const patient = new Patient(server)
  const requestId = await patient.ask(medicine)
  await one.answer('available')
  return patient.reserve(requestId, one)
}

const reopened = async (id: string) =>
  (
    await rows<{ reopened: number }>(sql`SELECT reopened FROM discovery.request WHERE id = ${id}`)
  )[0]?.reopened

describe('FR-ADM-020 the parameters of Appendix B', () => {
  it('are the same in the SRS and in the database', async () => {
    const srs = await readFile(new URL('../../../../docs/SRS.md', import.meta.url), 'utf8')
    const table = new Map(
      srs
        .split('\n')
        .filter((line) => /^\| P-\d+\w* \|/u.test(line))
        .map((line) => line.split('|').map((cell) => cell.trim()))
        .map(([, id = '', , standard = '', range = '', unit = '', mode = '']) => [
          id,
          // P-23 is written as "1–10 | max 1–50".
          {
            standard: Number(standard.split('–').at(-1)),
            range: range.replace('max ', ''),
            unit,
            mode,
          },
        ]),
    )
    const stored = await server.database.current.select().from(parameter)
    expect(stored.map(({ id }) => id).toSorted()).toEqual(Object.values(PARAMETER_IDS).toSorted())
    for (const { id, standard, least, most, unit, mode } of stored) {
      expect({ id, ...table.get(id) }).toEqual({
        id,
        standard,
        range: `${least}–${most}`,
        unit,
        mode: mode === 'LIVE' ? 'Live' : 'Fixed',
      })
    }
  })

  it('stay inside their range, and fit together', async () => {
    await expect(set('P-04', 29)).rejects.toMatchObject({ code: 'request-invalid' })
    await expect(set('P-04', 241)).rejects.toThrow('P-04 must be 30 to 240')
    await expect(set('P-99', 5)).rejects.toMatchObject({ code: 'not-found' })
    await set('P-03', 20)
    await expect(set('P-22', 20)).rejects.toThrow('P-22 must be 3 to 19')
    expect(await refused(insertSet('{"P-22": 20}'))).toContain('fit together: P-67 < P-22 < P-03')
    expect(await values()).toMatchObject({ requestOpenMinutes: 20, confirmMinutes: 10 })
    // The reminder must come after the medicines were set aside.
    await set('P-04', 30)
    await expect(set('P-44', 30)).rejects.toThrow('P-44 must be 5 to 29')
    expect(await refused(insertSet('{"P-44": 30}'))).toContain('fit together: P-44 < P-04')
    await set('P-44', 29)
    // The other way round too.
    await expect(set('P-22', 2)).rejects.toThrow('P-22 must be 3 to 19')
    expect(await refused(insertSet('{"P-67": 10}'))).toContain('allowed range: P-67')
  })

  it('are also checked by the database', async () => {
    expect(await refused(insertSet('{"P-04": 500}'))).toContain('allowed range: P-04')
    expect(await refused(insertSet('{"P-04": 60.5}'))).toContain('allowed range: P-04')
    expect(await refused(insertSet('{"P-04": "60"}'))).toContain('allowed range: P-04')
    expect(await refused(insertSet('{"P-04": null}'))).toContain('allowed range: P-04')
    expect(await refused(insertSet('{"P-99": 1}'))).toContain('allowed range: P-99')
    expect(await refused(insertSet('{"P-04": 90}', 2))).toContain('does not follow')
    expect(await refused(insertSet('{}'))).toContain('without a change')
    expect(await refused(insertSet('{"P-04": 90}', 1, 'Nobody says who'))).toContain('has_author')
    expect(await refused(sql`UPDATE admin.parameter_set SET reason = 'Other'`)).toContain('INV-06')
    expect(await refused(sql`DELETE FROM admin.parameter_set`)).toContain('INV-06')
  })
})

/** Does it as a migration would, looks at the result, and undoes everything. */
const migrate = async <T>(more: ReturnType<typeof sql>, look: () => Promise<T>): Promise<T> => {
  let seen: T | undefined
  const undone = new Error('Only a trial')
  const trial = server.database.transaction(async () => {
    await server.database.current.execute(more)
    await server.database.current.execute(sql`SELECT admin.add_parameters('9999')`)
    seen = await look()
    throw undone
  })
  await expect(trial).rejects.toBe(undone)
  return seen as T
}

describe('a later migration that brings a parameter', () => {
  const NEW = sql`INSERT INTO admin.parameter VALUES ('P-99a', 7, 1, 9, 'count', 'LIVE')`

  it('keeps the values in force and adds the standard of the new one', async () => {
    await set('P-04', 90)
    const { version } = await values()
    const [list, records, before] = await migrate(NEW, async () => [
      await service.list(),
      await rows(sql`
        SELECT actor_type, after -> 'changes' AS changes FROM audit.record
        WHERE entity_type = 'parameters' AND (after ->> 'version')::int > ${version}`),
      await server.app.get(Parameters).at(version),
    ])
    expect(list.find(({ id }) => id === 'P-04')).toMatchObject({ value: 90 })
    expect(list.find(({ id }) => id === 'P-99a')).toMatchObject({ value: 7 })
    expect(records).toEqual([{ actor_type: 'system', changes: { 'P-99a': { to: 7 } } }])
    expect(before).toMatchObject({ version, holdMinutes: 90 })
  })

  it('finds it, however it is typed', async () => {
    // The value that it has already, because in this trial nobody acts any more.
    const found = await migrate(NEW, async () => set('p-99A', 7))
    expect(found).toMatchObject({ changed: false, before: { id: 'P-99a' } })
  })

  it('an old version without a parameter has its standard', async () => {
    const without = await migrate(sql`SELECT 1`, async () => 0).catch(() => 'refused')
    // Nothing new means no new version.
    expect(without).toBe('refused')
    const old = await server.database
      .transaction(async () => {
        const db = server.database.current
        // Only a trial: as if P-04 had come later than this version.
        await db.execute(sql`SET LOCAL session_replication_role = replica`)
        await db.execute(sql`UPDATE admin.parameter_set SET "values" = "values" - 'P-04'`)
        throw Object.assign(new Error('Only a trial'), {
          seen: await server.app.get(Parameters).current(),
        })
      })
      .catch((error: unknown) => (error as { seen: unknown }).seen)
    expect(old).toMatchObject({ holdMinutes: 120, confirmMinutes: 10 })
  })
})

describe('FR-ADM-022 a change', () => {
  it('is recorded with the old and the new value, the person and the reason', async () => {
    const { version } = await values()
    expect(await set('P-04', 90)).toMatchObject({ changed: true, before: { value: 120 } })
    const [record] = await rows<Record<string, unknown>>(sql`
      SELECT actor_type, channel, action, after FROM audit.record
      WHERE entity_type = 'parameters' ORDER BY seq DESC LIMIT 1`)
    expect(record).toEqual({
      actor_type: 'operator',
      channel: 'command',
      action: 'created',
      after: {
        version: version + 1,
        changes: { 'P-04': { from: 120, to: 90 } },
        reason: 'A test',
      },
    })
    const [stored] = await server.database.current
      .select()
      .from(parameterSet)
      .where(sql`version = ${version + 1}`)
    expect(stored?.changedBy).toMatch(/^[\da-f-]{36}$/u)
  })

  it('is only tried without --yes, and nothing happens if it was so already', async () => {
    const { version } = await values()
    expect(await set('P-04', 90, false)).toMatchObject({ after: { value: 90 } })
    expect(await set('P-04', 120)).toMatchObject({ changed: false })
    expect(await values()).toMatchObject({ version, holdMinutes: 120 })
  })

  it('does not get lost when two people change something at the same moment', async () => {
    await Promise.all([set('P-04', 90), set('P-11', 7), set('P-34', 14)])
    expect(await values()).toMatchObject({
      holdMinutes: 90,
      visibleAnswers: 7,
      licenceWarningDays: 14,
    })
  })

  it('can be typed as a command', async () => {
    const type = async (...args: string[]) =>
      (await runCommand(service, readCommand(args))).join('\n')
    expect(await type('list')).toMatch(
      /P-04 +120 min +30 to 240 +only for what begins later: how long/u,
    )
    // Whoever changes something must know what it is.
    expect(await type('list')).not.toMatch(/: ?$/mu)
    const change = ['set', 'p-04', '90', '--as', administrator, '--reason', 'Shorter evenings']
    expect(await type(...change)).toContain('Add --yes')
    expect(await type(...change, '--yes')).toContain('Done.')
    expect(await type(...change, '--yes')).toContain('It was so already')
    expect(() => readCommand(['set', 'P-04', '90', '--as', 'Me'])).toThrow('Usage')
    expect(() => readCommand(['set', 'P-04', '9.5', '--as', 'Me', '--reason', 'Why'])).toThrow(
      'whole number',
    )
    const wrong = service.change(
      'Nobody',
      { id: 'P-04', value: 60, reason: 'Why' },
      { store: true },
    )
    await expect(wrong).rejects.toThrow('administrators have the name')
    expect(explain(new Error('Query', { cause: new Error('The reason') }))).toBe('The reason')
  })
})

/** So late that a failed hold has to give more time. With enough time left, it uses up nothing. */
async function reserveLate(patient: Patient, requestId: string, pharmacy: Pharmacy) {
  await server.database.current.execute(sql`
    UPDATE discovery.request SET expires_at = now() + interval '1 minute' WHERE id = ${requestId}`)
  return patient.reserve(requestId, pharmacy)
}

describe('INV-06 QS-16 FR-ADM-021 a change while something runs', () => {
  it('leaves the deadlines that exist, and is used for what begins later', async () => {
    const confirmed = await reserve()
    await one.setAside(confirmed)
    const waiting = await reserve()
    await set('P-04', 60)
    await set('P-22', 5)
    expect((await minutes(confirmed))?.hold).toBeCloseTo(120, 1)
    expect((await minutes(waiting))?.confirm).toBeCloseTo(10, 1)
    // The hold begins when the pharmacy confirms, so it takes the value of that moment.
    await one.setAside(waiting)
    expect((await minutes(waiting))?.hold).toBeCloseTo(60, 1)
    expect((await minutes(await reserve()))?.confirm).toBeCloseTo(5, 1)
  })

  it('FR-REQ-045 a request keeps the extra time and the number of times it began with', async () => {
    const patient = new Patient(server)
    const old = await patient.ask(medicine)
    await one.answer('available')
    await set('P-66', 0)
    await one.decline(await reserveLate(patient, old, one), 'other')
    expect(await reopened(old)).toBe(1)
    await patient.longAgo()
    const later = await patient.ask(medicine)
    await one.answer('available')
    await one.decline(await reserveLate(patient, later, one), 'other')
    expect(await reopened(later)).toBe(0)
  })

  it('works at the end of the allowed range', async () => {
    await set('P-66', 5)
    const patient = new Patient(server)
    const requestId = await patient.ask(medicine)
    for (let time = 1; time <= 5; time += 1) {
      // One pharmacy after the other offers it again.
      const pharmacy = time % 2 === 0 ? two : one
      await (time <= 2 ? pharmacy.answer('available') : pharmacy.change('available'))
      await pharmacy.decline(await reserveLate(patient, requestId, pharmacy), 'other')
    }
    const [request] = await rows<{ reopened: number }>(
      sql`SELECT reopened FROM discovery.request WHERE id = ${requestId}`,
    )
    expect(request?.reopened).toBe(5)
  })
})

describe('FR-ADM-021 a live limit counts at once', () => {
  it('P-23 how many packs', async () => {
    const patient = new Patient(server)
    const search = async () =>
      JSON.parse(await patient.read('/v1/medicines?text=insulin')) as { mostPacks: number }
    expect(await search()).toMatchObject({ mostPacks: 10 })
    const body = asking(medicine, 11)
    expect(await refusal(patient.send('/v1/requests', body))).toEqual({
      status: 400,
      code: 'too-many-packs',
    })
    await set('P-23', 50)
    expect(await search()).toMatchObject({ mostPacks: 50 })
    await patient.ask(medicine, 50)
    await one.answer('available')
    // Whoever asked for more before keeps it.
    await set('P-23', 2)
    expect(await patient.requests()).toMatchObject([{ lines: [{ packs: 50 }] }])
  })

  it('P-11 how many answers, P-34 and P-67 what a pharmacy is told', async () => {
    const patient = new Patient(server)
    await patient.ask(medicine)
    await one.answer('available')
    await two.answer('available')
    await set('P-11', 1)
    expect((await patient.requests())[0]?.offers).toHaveLength(1)
    expect(await one.profile()).toMatchObject({ ringAgainMinutes: 2 })
    await set('P-67', 1)
    expect(await one.profile()).toMatchObject({ ringAgainMinutes: 1 })
  })
})
