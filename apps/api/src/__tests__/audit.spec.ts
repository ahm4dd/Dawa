import {
  created,
  done,
  foundMedicines,
  issuedInvitation,
  passkeyOptions,
  registeredPharmacyList,
  patientRequestList,
  pharmacyRequestList,
} from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { ActingContext } from '@/app/audit/acting.js'
import { AuditService } from '@/modules/audit/index.js'
import { EndOverdueRequestsHandler } from '@/modules/discovery/application/commands/end-overdue-requests.handler.js'
import { RequestReservations } from '@/modules/discovery/index.js'

import { Authenticator } from './authenticator.js'
import { Browser, firstAdministrator } from './browser.js'
import { bySystem, startServer } from './server.js'

import type { TestServer } from './server.js'
import type { AuditSearch } from '@/modules/audit/index.js'
import type { Medicine } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

interface Entry {
  readonly seq: number
  readonly actor_type: string
  readonly actor_id: string | null
  readonly pharmacy_id: string | null
  readonly channel: string
  readonly action: string
  readonly entity_type: string
  readonly entity_id: string | null
  readonly before: Record<string, unknown> | null
  readonly after: Record<string, unknown> | null
  readonly correlation_id: string
}

const CODE = /^p-[0-9a-f]{32}$/u

let server: TestServer
let admin: Browser
let owner: Browser
let patient: Browser
let pharmacyId = ''
let adminId = ''
let ownerId = ''
let patientId = ''

const run = async <T = Record<string, unknown>>(statement: SQL): Promise<T[]> =>
  ((await server.database.current.execute(statement)) as unknown as { rows: T[] }).rows
const everything = async (): Promise<Entry[]> => run(sql`SELECT * FROM audit.record ORDER BY seq`)
/** What `work` has added to the audit record. */
async function added(work: () => Promise<unknown>): Promise<Entry[]> {
  const before = (await everything()).length
  await work()
  return (await everything()).slice(before)
}
/** "who action entity: before > after" is easier to compare than whole rows. */
const short = ({ actor_type, action, entity_type, before, after }: Entry): string =>
  [actor_type, action, entity_type, before?.['state'], after?.['state']].filter(Boolean).join(' ')
const reason = async (work: Promise<unknown>): Promise<string> =>
  work.then(
    () => 'accepted',
    (error: unknown) => String((error as { cause?: unknown }).cause ?? error),
  )

beforeAll(async () => {
  server = await startServer(undefined, undefined, { port: 4000, trustedProxies: 1 })
  admin = await firstAdministrator(server)
  const [pharmacy] = await admin.get('/v1/pharmacies', registeredPharmacyList)
  pharmacyId = pharmacy?.id ?? ''
  const invited = await admin.invite({ kind: 'staff', name: 'Dilan', role: 'owner', pharmacyId })
  owner = await new Browser(server).join(invited.code)
  patient = await new Browser(server).join((await admin.invite({ kind: 'patient' })).code)
  adminId = (await admin.person())?.id ?? ''
  ownerId = (await owner.person())?.id ?? ''
  patientId = (await patient.person())?.id ?? ''
})
/** Otherwise the next test would meet the limit of open requests (FR-ABU-002). */
afterEach(async () => {
  await run(sql`
    UPDATE discovery.request
    SET submitted_at = submitted_at - interval '2 hours', expires_at = now()
    WHERE state IN ('OPEN', 'SATISFIED')`)
  await server.app.get(EndOverdueRequestsHandler).execute()
})
afterAll(async () => server.stop())

const base = (): string => `/v1/pharmacies/${pharmacyId}`
async function medicine(): Promise<Medicine> {
  const [first] = (await patient.get('/v1/medicines?text=insulin%20glargine', foundMedicines))
    .medicines
  if (!first) throw new Error('No medicine')
  return first
}
async function ask(): Promise<string> {
  const body = { lines: [{ medicineId: (await medicine()).id, packs: 1 }] }
  // Whatever was asked before does not count for the limits any more.
  await run(sql`
    UPDATE discovery.request SET submitted_at = submitted_at - interval '8 days'
    WHERE patient_id = ${patientId}`)
  return (await patient.post('/v1/requests', created, body)).id
}
async function answer(): Promise<void> {
  const [newest] = await owner.get(`${base()}/broadcasts`, pharmacyRequestList)
  const answers = newest?.lines.map(({ id }) => ({ lineId: id, answer: 'available' }))
  await owner.post(`${base()}/broadcasts/${newest?.id}/responses`, done, { answers })
}
/** Looks at the offers first, because only what was shown can be reserved. */
async function reserveBody(requestId: string): Promise<object> {
  const own = await patient.get('/v1/requests', patientRequestList)
  const lines = own.find(({ id }) => id === requestId)?.lines ?? []
  return { requestId, pharmacyId, lineIds: lines.map(({ id }) => id) }
}
const reserve = async (requestId: string): Promise<string> =>
  (await patient.post('/v1/reservations', created, await reserveBody(requestId))).id

const timeEnds = async (requestId: string): Promise<unknown> =>
  run(sql`UPDATE discovery.request
    SET submitted_at = submitted_at - interval '2 hours', expires_at = now()
    WHERE id = ${requestId}`)
/** A command of the patient reaches the request, as every command about a reservation does. */
const comeBy = async (requestId: string): Promise<void> =>
  server.app
    .get(ActingContext)
    .forRequest({ params: {}, user: await actor(patientId) }, async () =>
      server.database.transaction(async () => server.app.get(RequestReservations).lock(requestId)),
    )

/** What happens when somebody comes to a request whose time has just ended. */
const whenOver = async (work: (requestId: string) => Promise<unknown>): Promise<Entry[]> => {
  const requestId = await ask()
  await timeEnds(requestId)
  return added(async () => work(requestId))
}

describe('INV-14 every change leaves exactly one record', () => {
  it('from asking to collecting', async () => {
    const entries = await added(async () => {
      const requestId = await ask()
      await answer()
      const reservationId = await reserve(requestId)
      await owner.post(`${base()}/reservations/${reservationId}/confirm`, done)
      const [{ pickup_code: code } = {}] = await run(
        sql`SELECT pickup_code FROM reservation.reservation WHERE id = ${reservationId}`,
      )
      await owner.post(`${base()}/reservations/${reservationId}/collect`, done, { code })
    })
    expect(entries.map((entry) => short(entry))).toEqual([
      'patient created request DRAFT',
      'patient changed request DRAFT OPEN',
      'patient created reservation PENDING_CONFIRMATION',
      'patient changed request OPEN SATISFIED',
      'staff changed reservation PENDING_CONFIRMATION CONFIRMED',
      'staff changed reservation CONFIRMED COLLECTED',
    ])
    expect(entries.at(-1)).toMatchObject({
      actor_id: ownerId,
      pharmacy_id: pharmacyId,
      channel: 'web',
    })
    // One request to the server has one number, and the next one has another.
    const [first, second, third] = entries.map((entry) => entry.correlation_id)
    expect(second).toBe(first)
    expect(third).not.toBe(first)
  })

  it('refusing, cancelling and closing', async () => {
    const entries = await added(async () => {
      const requestId = await ask()
      await answer()
      await patient.post(`/v1/reservations/${await reserve(requestId)}/cancel`, done)
      const declined = `${base()}/reservations/${await reserve(requestId)}/decline`
      await owner.post(declined, done, { reason: 'cannot-hold' })
      await patient.post(`/v1/requests/${requestId}/close`, done)
    })
    const steps = entries.map((entry) => short(entry))
    expect(steps).toContain('patient changed reservation PENDING_CONFIRMATION CANCELLED_BY_PATIENT')
    expect(steps).toContain('staff changed reservation PENDING_CONFIRMATION DECLINED')
    expect(steps.at(-1)).toBe('patient changed request OPEN CLOSED')
    expect(entries.find(({ after }) => after?.['state'] === 'DECLINED')?.after).toEqual({
      state: 'DECLINED',
      decline_reason: 'CANNOT_HOLD',
    })
  })

  it('says that time has ended a request, also when a person came by', async () => {
    const byClock = await whenOver(async () => server.app.get(EndOverdueRequestsHandler).execute())
    expect(byClock.map((entry) => short(entry))).toEqual(['system changed request OPEN EXPIRED'])
    // Looking at it in a command ends it as well, if the command itself goes through.
    const byPerson = await whenOver(comeBy)
    expect(byPerson.map((entry) => short(entry))).toEqual(['system changed request OPEN EXPIRED'])
    expect(byPerson[0]).toMatchObject({ actor_id: null, channel: 'system' })
  })

  it('FR-AUD-002 also when one of its medicines was reserved before', async () => {
    const requestId = await ask()
    await answer()
    await patient.post(`/v1/reservations/${await reserve(requestId)}/cancel`, done)
    await timeEnds(requestId)
    const entries = await added(async () => comeBy(requestId))
    expect(entries.map((entry) => short(entry))).toEqual(['system changed request OPEN CLOSED'])
  })

  it('FR-AUD-002 every step of a request has one record, and only time is the system', async () => {
    const requestId = await ask()
    const actors: Record<string, string[]> = {}
    const steps = await run<{ from_state: string; to_state: string }>(sql`
      SELECT from_state, to_state FROM kernel.allowed_transition
      WHERE entity = 'request' AND from_state <> 'DRAFT'`)
    const tryAll = server.app.get(ActingContext).asOperator(async () =>
      server.database.transaction(async () => {
        // It would ask whether the time is really over, or the medicines really reserved.
        await run(sql`ALTER TABLE discovery.request DISABLE TRIGGER request_in_time`)
        for (const { from_state: from, to_state: to } of steps) {
          for (const byPatient of to === 'CLOSED' ? [false, true] : [false]) {
            await run(sql`SET LOCAL session_replication_role = replica`)
            await run(sql`UPDATE discovery.request SET state = ${from}, closed_by_patient = false
              WHERE id = ${requestId}`)
            await run(sql`SET LOCAL session_replication_role = origin`)
            const entries = await added(async () =>
              run(sql`UPDATE discovery.request SET state = ${to}, closed_by_patient = ${byPatient}
                WHERE id = ${requestId}`),
            )
            const step = `${from} ${to}${byPatient ? ' by the patient' : ''}`
            actors[step] = entries.map(({ actor_type: who }) => who)
          }
        }
        throw new Error('undo')
      }),
    )
    await expect(tryAll).rejects.toThrow('undo')
    expect(actors).toEqual({
      'OPEN SATISFIED': ['operator'],
      'OPEN HOLDING': ['system'],
      'OPEN EXPIRED': ['system'],
      'OPEN CLOSED': ['system'],
      'OPEN CLOSED by the patient': ['operator'],
      'SATISFIED OPEN': ['operator'],
      'SATISFIED HOLDING': ['system'],
      'SATISFIED CLOSED': ['system'],
      'SATISFIED CLOSED by the patient': ['operator'],
      'HOLDING OPEN': ['operator'],
      // Its time was over long before. Whoever ends the last reservation closes it.
      'HOLDING CLOSED': ['operator'],
      'HOLDING CLOSED by the patient': ['operator'],
    })
  })

  it('pausing and resuming', async () => {
    const entries = await added(async () => {
      await owner.post(`${base()}/pause`, done, { minutes: 15 })
      await owner.post(`${base()}/resume`, done)
    })
    expect(entries.map((entry) => short(entry))).toEqual([
      'staff changed pharmacy',
      'staff changed pharmacy',
    ])
    expect(Object.keys(entries[0]?.after ?? {}).toSorted()).toEqual(['paused_at', 'paused_until'])
    expect(entries[1]?.after).toEqual({ paused_at: null, paused_until: null })
  })

  it('inviting, joining, a new role, a lost phone and leaving', async () => {
    let id = ''
    const entries = await added(async () => {
      const { code } = await owner.inviteStaff(pharmacyId, 'Ara', 'assistant')
      const ara = await new Browser(server).join(code)
      id = (await ara.person())?.id ?? ''
      await admin.post(`${base()}/staff/${id}/role`, done, { role: 'pharmacist' })
      await owner.post(`${base()}/staff/${id}/new-device`, issuedInvitation)
      await owner.post(`${base()}/staff/${id}/remove`, done)
    })
    expect(entries.map((entry) => short(entry))).toEqual([
      'staff created invitation',
      'staff changed invitation',
      'staff created account ACTIVE',
      'staff created staff',
      'staff created passkey',
      'staff signed-in account',
      'admin changed staff',
      'staff removed passkey',
      'staff created invitation',
      'staff changed staff',
      'staff changed account ACTIVE SUSPENDED',
      'staff changed invitation',
    ])
    // Ara joins as Ara, not as the owner who sent the invitation.
    expect(entries.slice(0, 6).map(({ actor_id }) => actor_id)).toEqual([
      ownerId,
      id,
      id,
      id,
      id,
      id,
    ])
    expect(entries[6]).toMatchObject({
      actor_id: adminId,
      // An administrator does not act for the pharmacy.
      pharmacy_id: null,
      entity_id: id,
      before: { role: 'ASSISTANT' },
      after: { role: 'PHARMACIST' },
    })
    expect(JSON.stringify(entries)).not.toContain('Ara')
  })

  it('nothing, when the change is undone or changes nothing', async () => {
    const requestId = await ask()
    await answer()
    await reserve(requestId)
    const entries = await added(async () => {
      expect((await patient.send('/v1/reservations', await reserveBody(requestId))).status).toBe(
        409,
      )
      expect((await patient.send(`/v1/requests/${requestId}/close`)).status).toBe(409)
      const same = sql`UPDATE pharmacy.pharmacy SET phone = phone`
      await bySystem(server, async () => server.database.current.execute(same))
    })
    expect(entries).toEqual([])
  })

  it('the database refuses a change if nobody says who makes it', async () => {
    const statements = [
      sql`INSERT INTO discovery.request (patient_id, param_version, public_ref)
        VALUES (${patientId}, 1, 'R-AAAAA')`,
      sql`UPDATE pharmacy.pharmacy SET phone = 'new'`,
      sql`INSERT INTO identity.account (kind, name) VALUES ('admin', 'Nobody')`,
      sql`DELETE FROM identity.passkey WHERE account_id = ${patientId}`,
      sql`SELECT audit.write_event('signed-in', 'account', ${patientId}, NULL)`,
    ]
    for (const statement of statements) {
      expect(await reason(run(statement))).toContain('INV-14')
      // The connection has just been used by somebody, and must have forgotten them.
      const inOne = server.database.transaction(async () => run(statement))
      expect(await reason(inOne)).toContain('INV-14')
    }
  })

  it('no table with a state has been forgotten', async () => {
    const forgotten = await run(sql`
      SELECT c.oid::regclass::text AS name FROM pg_class c
      JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname IN ('state', 'role', 'paused_at')
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relkind = 'r'
        AND n.nspname IN ('catalogue', 'discovery', 'identity', 'pharmacy', 'reservation')
        AND NOT EXISTS (
          SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
          WHERE t.tgrelid = c.oid AND p.proname = 'record_change')`)
    expect(forgotten).toEqual([])
  })
})

/** The person as the guards would give them. */
async function actor(accountId: string) {
  return {
    accountId,
    kind: 'patient',
    name: null,
    memberships: [],
    sessionId: null,
    confirmedAt: new Date(),
  } as const
}

const steps = async (work: () => Promise<unknown>): Promise<unknown[]> =>
  (await added(work)).map((entry) => [short(entry), entry.after])

describe('FR-AUD-001 signing in', () => {
  it('in, confirmed, out and out everywhere', async () => {
    const extra = owner.another()
    expect(
      await steps(async () => {
        await extra.signIn()
        await extra.confirm()
        await extra.post('/v1/session/end', done)
        await extra.signIn()
        await extra.post('/v1/session/end-everywhere', done)
      }),
    ).toEqual([
      ['staff signed-in account', { method: 'passkey' }],
      ['staff confirmed account', null],
      ['staff signed-out account', null],
      ['staff signed-in account', { method: 'passkey' }],
      ['staff signed-out-everywhere account', null],
    ])
    await owner.signIn()
  })

  it('refused with a wrong code, a wrong key, and as somebody who was removed', async () => {
    const stranger = new Browser(server)
    expect(
      await steps(async () => {
        await stranger.send('/v1/join/look-up', { code: 'AAAA-BBBB-CCCC' })
        await stranger.signIn()
      }),
    ).toEqual([
      ['unknown join-refused account', { reason: 'invitation-invalid' }],
      ['unknown sign-in-refused account', { reason: 'passkey-refused' }],
    ])

    const { code } = await owner.inviteStaff(pharmacyId, 'Leaver', 'assistant')
    const leaver = await new Browser(server).join(code)
    const id = (await leaver.person())?.id ?? ''
    await owner.post(`${base()}/staff/${id}/remove`, done)
    const [entry] = await added(async () => leaver.signIn())
    // We know whose key it was, but nobody is signed in.
    expect(entry).toMatchObject({ actor_type: 'unknown', actor_id: null, entity_id: id })
  })

  it('refused joining stays on record although everything else is undone', async () => {
    const { code } = await admin.invite({ kind: 'patient' })
    const young = new Browser(server)
    const body = await young.joinBody(code, false)
    expect(await steps(async () => young.send('/v1/join', body))).toEqual([
      ['unknown join-refused account', { reason: 'adults-only' }],
    ])
  })

  it('confirming with the key of somebody else', async () => {
    const thief = patient.another()
    await thief.signIn()
    Object.assign(thief, { phone: owner.phone })
    expect(await steps(async () => thief.confirm())).toEqual([
      ['patient confirm-refused account', null],
    ])
  })

  it('a second key', async () => {
    const options = await patient.post('/v1/account/passkeys/options', passkeyOptions)
    const made = new Authenticator().create(options)
    const [entry] = await added(async () => patient.post('/v1/account/passkeys', done, made))
    expect(entry).toMatchObject({
      actor_type: 'patient',
      action: 'created',
      entity_type: 'passkey',
    })
    expect(JSON.stringify(entry)).not.toContain(made.id)
  })
})

describe('FR-AUD-002 patients stay unknown in the audit record', () => {
  it('has no account ID, session or key of a patient, and no name or medicine', async () => {
    const [{ product_id: productId } = {}] = await run(
      sql`SELECT product_id FROM discovery.request_line LIMIT 1`,
    )
    const { name } = await medicine()
    const [{ id: sessionId } = {}] = await run(
      sql`SELECT id FROM identity.session WHERE account_id = ${patientId}`,
    )
    const text = JSON.stringify(await everything())
    for (const secret of [patientId, productId, name, sessionId, 'Dilan', 'First']) {
      expect(String(secret).length).toBeGreaterThan(3)
      expect(text).not.toContain(secret)
    }
  })

  it('uses one code a day, another for the account, and another on the next day', async () => {
    const mine = (await everything()).filter(({ actor_type }) => actor_type === 'patient')
    const codesOf = (types: string[]): Set<string | null> =>
      new Set(mine.flatMap((e) => (types.includes(e.entity_type) ? [e.actor_id] : [])))
    const [activity, account] = [
      codesOf(['request', 'reservation']),
      codesOf(['account', 'passkey']),
    ]
    expect([...activity][0]).toMatch(CODE)
    expect(activity.size).toBe(1)
    // The time of joining finds the account. It must not lead on to the requests.
    expect([...account].filter((code) => activity.has(code))).toEqual([])

    await run(sql`INSERT INTO audit.patient_key (day, key)
      VALUES (audit.today() + 1, audit.gen_random_bytes(32)) ON CONFLICT DO NOTHING`)
    const codes = await run(sql`SELECT audit.patient_code(${patientId}, 'activity', day) AS code
      FROM audit.patient_key ORDER BY day`)
    expect(codes[0]?.['code']).toBe([...activity][0])
    expect(codes[1]?.['code']).toMatch(CODE)
    expect(codes[1]).not.toEqual(codes[0])
  })
})

describe('FR-AUD-003 nobody can change or delete a record', () => {
  it.each([
    'UPDATE audit.record SET action = $$other$$',
    'UPDATE audit.record SET action = $$other$$ WHERE false',
    'DELETE FROM audit.record',
    'TRUNCATE audit.record',
    'UPDATE audit.patient_key SET key = audit.gen_random_bytes(32)',
    'DELETE FROM audit.patient_key',
    'TRUNCATE audit.patient_key',
  ])('%s', async (statement) => {
    const before = await everything()
    expect(await reason(run(sql.raw(statement)))).toContain('FR-AUD-003')
    expect(await everything()).toEqual(before)
  })
})

const search = async (conditions: AuditSearch, name = 'First'): Promise<string[]> => {
  let text = ''
  for await (const part of server.app.get(AuditService).export(name, conditions)) text += part
  const [, ...lines] = text.trimEnd().split('\r\n')
  return lines
}

async function searchBadly(): Promise<void> {
  await expect(search({}, 'Nobody')).rejects.toThrow('0 administrators')
  const byId = search({ entityType: 'account', entityId: patientId })
  await expect(byId).rejects.toThrow('--person')
  await expect(search({ entityId: patientId })).rejects.toThrow('--person')
}

describe('FR-AUD-005 searching', () => {
  it('finds what a patient did, by the account', async () => {
    const lines = await search({ person: patientId })
    const text = lines.join('\n')
    for (const expected of [',request,', ',reservation,', ',signed-in,', ',passkey,']) {
      expect(text).toContain(expected)
    }
    expect(text).not.toContain(ownerId)
    const other = await new Browser(server).join((await admin.invite({ kind: 'patient' })).code)
    const theirs = await search({ person: (await other.person())?.id })
    expect(theirs.join('\n')).not.toContain(',request,')
  })

  it('finds one entity, one action and one time', async () => {
    const requestId = await ask()
    expect(await search({ entityType: 'request', entityId: requestId })).toHaveLength(2)
    expect(
      await search({ action: 'created', entityType: 'request', entityId: requestId }),
    ).toHaveLength(1)
    expect(await search({ until: new Date('2020-01-01') })).toEqual([])
    expect(await search({ from: new Date(Date.now() + 60_000) })).toEqual([])
  })

  it('reads everything, also when there are more records than one part', async () => {
    await bySystem(server, async () =>
      run(sql`SELECT audit.write_event('many', 'audit', NULL, NULL) FROM generate_series(1, 2100)`),
    )
    const lines = await search({ action: 'many' })
    expect(lines).toHaveLength(2100)
    expect(new Set(lines.map((line) => line.split(',')[0])).size).toBe(2100)
  })

  it('is on record itself, without the ID of the patient', async () => {
    const from = new Date('2026-01-01T00:00:00Z')
    const [entry, ...others] = await added(async () => search({ person: patientId, from }))
    expect(others).toEqual([])
    expect(entry).toMatchObject({
      // The name was only typed, so the record does not say that this administrator has done it.
      actor_type: 'operator',
      actor_id: null,
      channel: 'command',
      action: 'searched',
      entity_id: expect.stringMatching(CODE),
      after: { claimedBy: adminId, from: from.toISOString() },
    })
  })

  it('works only for a known administrator, and not with the ID of an account', async () => {
    expect(await added(searchBadly)).toEqual([])
  })
})

it('an error has the same number as the audit record', async () => {
  let number = ''
  const [entry] = await added(async () => {
    const response = await new Browser(server).send('/v1/join/look-up', { code: 'AAAA-BBBB-CCCC' })
    const { instance } = (await response.json()) as { instance: string }
    number = instance
  })
  expect(number).toBe(`urn:uuid:${entry?.correlation_id}`)
})

it('the first people of a new day share one key', async () => {
  // Only the owner of the tables can do this, as if there had been no transaction today.
  await run(sql`ALTER TABLE audit.patient_key DISABLE TRIGGER USER`)
  await run(sql`DELETE FROM audit.patient_key`)
  await run(sql`ALTER TABLE audit.patient_key ENABLE TRIGGER USER`)
  const context = server.app.get(ActingContext)
  const caller = { params: {}, user: await actor(patientId) }
  const write = async (): Promise<unknown> =>
    context.forRequest(caller, async () =>
      server.database.transaction(async () =>
        run(sql`SELECT audit.write_event('greeted', 'audit', NULL, NULL)`),
      ),
    )
  const entries = await added(async () => Promise.all(Array.from({ length: 8 }, write)))
  expect(entries).toHaveLength(8)
  expect(new Set(entries.map(({ actor_id }) => actor_id)).size).toBe(1)
  expect(await run(sql`SELECT day FROM audit.patient_key`)).toHaveLength(1)
})
