import {
  done,
  issuedInvitation,
  ownPasskeyList,
  passkeyOptions,
  registeredPharmacyList,
  signInPlaceList,
  staffList,
} from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { InvitationService } from '@/modules/identity/index.js'

import { Authenticator } from './authenticator.js'
import { ACCEPTED, Browser, firstAdministrator } from './browser.js'
import { refusal } from './people.js'
import { openStream, startServer } from './server.js'

import type { TestServer } from './server.js'
import type { PharmacyRef } from '@dawa/contracts'

const INVALID = { status: 404, code: 'invitation-invalid' }
const REFUSED = { status: 401, code: 'passkey-refused' }
const SIGNED_OUT = { status: 401, code: 'signed-out' }
const FORBIDDEN = { status: 403, code: 'forbidden' }
const CONFIRM = { status: 403, code: 'confirm-first' }

let server: TestServer
let admin: Browser
let one: PharmacyRef
let two: PharmacyRef
let owner: Browser

beforeAll(async () => {
  server = await startServer(undefined, undefined, {
    port: 4000,
    trustedProxies: 1,
  })
  admin = await firstAdministrator(server)
  const [first, second] = await admin.get('/v1/pharmacies', registeredPharmacyList)
  if (!first || !second) throw new Error('No sample pharmacies')
  one = first
  two = second
  owner = await joined({ kind: 'staff', name: 'Owner', role: 'owner', pharmacyId: one.id })
})
afterAll(async () => server.stop())

async function joined(body: Parameters<Browser['invite']>[0]): Promise<Browser> {
  return new Browser(server).join((await admin.invite(body)).code)
}
const newPatient = async (): Promise<Browser> => joined({ kind: 'patient' })
async function colleague(name = 'Assistant'): Promise<{ browser: Browser; id: string }> {
  const { code } = await owner.inviteStaff(one.id, name, 'assistant')
  const browser = await new Browser(server).join(code)
  return { browser, id: (await browser.person())?.id ?? '' }
}
const run = async (statement: ReturnType<typeof sql>): Promise<Record<string, unknown>[]> =>
  ((await server.database.current.execute(statement)) as unknown as { rows: [] }).rows
const accounts = async (): Promise<number> =>
  Number((await run(sql`SELECT count(*) AS n FROM identity.account`))[0]?.['n'])
/** The transactions that wait for another one right now. */
const stopped = async (): Promise<unknown> =>
  run(sql`SELECT 1 AS one FROM pg_stat_activity
    WHERE datname = current_database() AND wait_event_type = 'Lock'`)
/** As if the person had done nothing for this long. */
const idle = async (id: string, time: string): Promise<unknown> =>
  run(sql`UPDATE identity.session
    SET last_active_at = last_active_at - ${time}::interval WHERE account_id = ${id}`)

describe('joining', () => {
  it('FR-ACC-025 a patient joins with a code, however it is typed', async () => {
    const { code, link } = await admin.invite({ kind: 'patient' })
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/u)
    // After the #, so that the code is never sent with the address.
    expect(link).toBe(`http://localhost:4000/join#${code}`)
    const browser = new Browser(server)
    expect(await browser.lookUp(` ${code.toLowerCase().replaceAll('-', ' ')} `)).toEqual({
      kind: 'patient',
      newDevice: false,
      name: null,
      role: null,
      pharmacyNumber: null,
    })
    await browser.join(code)
    expect(await browser.person()).toMatchObject({ kind: 'patient', name: null, pharmacies: [] })
  })

  it('FR-ACC-025 a code works once, also for two people at the same moment', async () => {
    const { code } = await admin.invite({ kind: 'patient' })
    const before = await accounts()
    const people = [new Browser(server), new Browser(server), new Browser(server)]
    const bodies = await Promise.all(people.map(async (each) => each.joinBody(code)))
    const answers = await Promise.all(
      people.map(async (each, index) => each.send('/v1/join', bodies[index])),
    )
    expect(answers.map(({ status }) => status).toSorted()).toEqual([200, 404, 404])
    expect(await accounts()).toBe(before + 1)
    expect(await refusal(new Browser(server).send('/v1/join/look-up', { code }))).toEqual(INVALID)
  })

  it('FR-ACC-025 wrong, late and withdrawn codes get the same answer', async () => {
    const late = await admin.invite({ kind: 'patient' })
    await run(sql`UPDATE identity.invitation
      SET issued_at = issued_at - interval '73 hours', expires_at = now() WHERE id = ${late.id}`)
    const withdrawn = await admin.invite({ kind: 'patient' })
    await admin.post(`/v1/invitations/${withdrawn.id}/withdraw`, done)
    for (const code of ['AAAA-BBBB-CCCC', late.code, withdrawn.code, '0000-1111-OOOO']) {
      for (const path of ['look-up', 'options']) {
        const answer = new Browser(server).send(`/v1/join/${path}`, { code })
        expect(await refusal(answer)).toEqual(INVALID)
      }
    }
  })

  it('FR-ACC-009 a patient under 18 gets no account, and the code stays', async () => {
    const { code } = await admin.invite({ kind: 'patient' })
    const before = await accounts()
    const browser = new Browser(server)
    const answer = browser.send('/v1/join', await browser.joinBody(code, false))
    expect(await refusal(answer)).toEqual({ status: 403, code: 'adults-only' })
    expect(await accounts()).toBe(before)
    await browser.join(code)
  })

  it('FR-ACC-008 the accepted texts are stored with version and time', async () => {
    const id = (await (await newPatient()).person())?.id
    const stored = await run(sql`
      SELECT document, version, accepted_at IS NOT NULL AS timed
      FROM identity.acceptance WHERE account_id = ${id} ORDER BY document`)
    expect(stored).toEqual([
      { document: 'privacy', version: ACCEPTED.privacy, timed: true },
      { document: 'terms', version: ACCEPTED.terms, timed: true },
    ])
    const { code } = await admin.invite({ kind: 'patient' })
    const browser = new Browser(server)
    const old = { ...(await browser.joinBody(code)), accepted: { ...ACCEPTED, terms: 'old' } }
    expect((await browser.send('/v1/join', old)).status).toBe(400)
  })

  it.each([
    ['another website', { origin: 'https://dawa-login.example' }],
    ['another domain', { domain: 'evil.example' }],
    ['no fingerprint or PIN', { unverified: true }],
  ])('a passkey made with %s is refused, and nothing is kept', async (_name, tricks) => {
    const { code } = await admin.invite({ kind: 'patient' })
    const before = await accounts()
    const browser = new Browser(server)
    const answer = browser.send('/v1/join', await browser.joinBody(code, true, tricks))
    expect(await refusal(answer)).toEqual(REFUSED)
    expect(await accounts()).toBe(before)
    await browser.join(code)
  })

  it('INV-16 the owner joins first, and there is only one', async () => {
    const early = { kind: 'staff', name: 'Early', role: 'assistant', pharmacyId: two.id } as const
    expect(await refusal(admin.send('/v1/invitations', early))).toEqual({
      status: 409,
      code: 'owner-needed',
    })
    const codes = await Promise.all(
      ['Left', 'Right'].map(async (name) =>
        admin.invite({ kind: 'staff', name, role: 'owner', pharmacyId: two.id }),
      ),
    )
    const people = codes.map(() => new Browser(server))
    const bodies = await Promise.all(people.map(async (p, i) => p.joinBody(codes[i]?.code ?? '')))
    const answers = await Promise.all(people.map(async (p, i) => p.send('/v1/join', bodies[i])))
    expect(answers.map(({ status }) => status).toSorted()).toEqual([200, 409])
  })
})

describe('signing in', () => {
  it('FR-ACC-006 out and in again with the passkey', async () => {
    const patient = await newPatient()
    const before = await patient.person()
    await patient.post('/v1/session/end', done)
    expect(await patient.person()).toBeNull()
    expect(await refusal(patient.request('/v1/requests'))).toEqual(SIGNED_OUT)
    expect((await patient.signIn()).status).toBe(200)
    expect(await patient.person()).toEqual(before)
  })

  it('ADR-0009 the cookie is safe, and the database has only its hash', async () => {
    const patient = await newPatient()
    const answer = await patient.signIn()
    const cookie = answer.headers.getSetCookie().find((line) => line.includes('dawa_sid'))
    expect(cookie).toMatch(/^__Host-dawa_sid=[\w-]{43};/u)
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) {
      expect(cookie).toContain(part)
    }
    expect(cookie).not.toMatch(/domain/iu)
    const token = patient.cookies.get('__Host-dawa_sid')
    const stored = await run(sql`SELECT * FROM identity.session`)
    expect(JSON.stringify(stored)).not.toContain(token)
  })

  it('a new sign-in ends the old session of the browser', async () => {
    const patient = await newPatient()
    const old = patient.another()
    old.cookies.set('__Host-dawa_sid', patient.cookies.get('__Host-dawa_sid') ?? '')
    expect(await old.person()).not.toBeNull()
    await patient.signIn()
    expect(await old.person()).toBeNull()
  })

  it.each([
    ['another website', { origin: 'https://dawa-login.example' }],
    ['another domain', { domain: 'evil.example' }],
    ['no fingerprint or PIN', { unverified: true }],
  ])('a proof made with %s is refused', async (_name, tricks) => {
    const patient = (await newPatient()).another()
    expect(await refusal(patient.signIn(tricks))).toEqual(REFUSED)
    expect(await patient.person()).toBeNull()
  })

  it('a proof works once, only in its own browser, and only with the right key', async () => {
    const patient = (await newPatient()).another()
    const proof = await patient.proof()
    const thief = new Browser(server)
    expect(await refusal(thief.send('/v1/session', proof))).toEqual(REFUSED)
    const cookies = new Map(patient.cookies)
    expect((await patient.send('/v1/session', proof)).status).toBe(200)
    const replay = new Browser(server)
    for (const [name, value] of cookies) replay.cookies.set(name, value)
    expect(await refusal(replay.send('/v1/session', proof))).toEqual(REFUSED)

    const forger = new Browser(server)
    Object.assign(forger, { phone: patient.phone.forged() })
    expect(await refusal(forger.signIn())).toEqual(REFUSED)
    Object.assign(forger, { phone: new Authenticator() })
    expect(await refusal(forger.signIn())).toEqual(REFUSED)
  })

  it('a copied passkey is noticed by its counter', async () => {
    const patient = await newPatient()
    expect((await patient.signIn({ counter: 5 })).status).toBe(200)
    expect(await refusal(patient.another().signIn({ counter: 5 }))).toEqual(REFUSED)
    expect((await patient.signIn({ counter: 6 })).status).toBe(200)
  })

  it('NFR-SEC-10 no other website can use the session or sign somebody in', async () => {
    const patient = await newPatient()
    const [{ id: placeId = '' } = {}] = await patient.get('/v1/account/places', signInPlaceList)
    for (const headers of [
      { 'origin': 'https://evil.example', 'sec-fetch-site': 'cross-site' },
      { 'origin': 'http://staff.localhost:4000', 'sec-fetch-site': 'same-site' },
      { origin: 'https://evil.example' },
    ]) {
      const other = new Browser(server, headers as unknown as Record<string, string>)
      for (const [name, value] of patient.cookies) other.cookies.set(name, value)
      for (const path of [`/v1/account/places/${placeId}/end`, '/v1/session/end', '/v1/session']) {
        expect((await other.send(path)).status).toBe(403)
      }
    }
    expect(await patient.person()).not.toBeNull()
  })

  it('an address or a form cannot change anything', async () => {
    const patient = await newPatient()
    const form = await patient.request('/v1/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'packs=1',
    })
    expect(form.status).toBe(415)
    expect((await patient.request('/v1/session/end')).status).toBe(404)
    expect(await patient.person()).not.toBeNull()
  })
})

describe('the end of a session', () => {
  it.each([
    ['patient', '29 days', '30 days'],
    ['staff', '11 hours', '12 hours'],
    ['admin', '29 minutes', '30 minutes'],
  ])('NFR-SEC-10 %s: still there after %s, gone after %s', async (kind, early, late) => {
    const people = {
      patient: newPatient,
      staff: async () => (await colleague()).browser,
      admin: async () => joined({ kind: 'admin', name: 'Second' }),
    }
    const browser = await people[kind as keyof typeof people]()
    const id = (await browser.person())?.id ?? ''
    await idle(id, early)
    expect(await browser.person()).not.toBeNull()
    await idle(id, late)
    expect(await browser.person()).toBeNull()
  })

  it('NFR-SEC-10 staff sign in again after seven days, however busy they are', async () => {
    const { browser, id } = await colleague()
    await run(sql`UPDATE identity.session SET created_at = created_at - interval '7 days'
      WHERE account_id = ${id}`)
    expect(await browser.person()).toBeNull()
  })

  it('FR-ACC-006 on one other device, and on all of them', async () => {
    const phone = await newPatient()
    const tablet = phone.another()
    await tablet.signIn()
    const places = await phone.get('/v1/account/places', signInPlaceList)
    expect(places.map(({ isThis }) => isThis).toSorted()).toEqual([false, true])
    const other = places.find(({ isThis }) => !isThis)?.id ?? ''
    await phone.post(`/v1/account/places/${other}/end`, done)
    expect(await tablet.person()).toBeNull()
    expect(await phone.person()).not.toBeNull()

    await tablet.signIn()
    await tablet.post('/v1/session/end-everywhere', done)
    expect([await phone.person(), await tablet.person()]).toEqual([null, null])
  })

  it('nobody can end the session of somebody else', async () => {
    const [mine, theirs] = [await newPatient(), await newPatient()]
    const [place] = await theirs.get('/v1/account/places', signInPlaceList)
    const answer = mine.send(`/v1/account/places/${place?.id}/end`)
    expect(await refusal(answer)).toEqual({ status: 404, code: 'not-found' })
    expect(await theirs.person()).not.toBeNull()
  })

  it('an open live stream ends together with the session', async () => {
    const patient = await newPatient()
    const stream = await openStream(`${server.url}/v1/streams`, patient.headers())
    expect(await stream.next()).toBe('changed')
    const ended = untilClosed(stream)
    await patient.post('/v1/session/end', done)
    expect(await ended).toContain('The stream ended')
    await expect(openStream(`${server.url}/v1/streams`, patient.headers())).rejects.toThrow('401')
  })
})

describe('own passkeys', () => {
  it('removing the key of a lost phone also signs that phone out', async () => {
    const phone = await newPatient()
    const laptop = phone.another()
    await laptop.signIn()
    Object.assign(laptop, { phone: new Authenticator() })
    const options = await laptop.post('/v1/account/passkeys/options', passkeyOptions)
    await laptop.post('/v1/account/passkeys', done, laptop.phone.create(options))
    const [lost] = await laptop.get('/v1/account/passkeys', ownPasskeyList)
    await laptop.post(`/v1/account/passkeys/${lost?.id}/remove`, done)
    expect(await phone.person()).toBeNull()
    expect(await laptop.person()).not.toBeNull()
  })

  it('a second one can be added and the first removed, but never the last', async () => {
    const patient = await newPatient()
    const spare = patient.another()
    Object.assign(spare, { phone: new Authenticator() })
    const options = await patient.post('/v1/account/passkeys/options', passkeyOptions)
    await patient.post('/v1/account/passkeys', done, spare.phone.create(options))
    expect((await spare.signIn()).status).toBe(200)

    const [first, second] = await patient.get('/v1/account/passkeys', ownPasskeyList)
    await patient.post(`/v1/account/passkeys/${first?.id}/remove`, done)
    expect(await refusal(patient.another().signIn())).toEqual(REFUSED)
    // Removing a key signs out every other device, and the remaining key still works.
    expect(await spare.person()).toBeNull()
    expect((await spare.signIn()).status).toBe(200)
    expect(await refusal(spare.send(`/v1/account/passkeys/${second?.id}/remove`))).toEqual({
      status: 409,
      code: 'last-passkey',
    })
  })

  it('a passkey for one person cannot be given to another', async () => {
    const [mine, theirs] = [await newPatient(), await newPatient()]
    const options = await mine.post('/v1/account/passkeys/options', passkeyOptions)
    const made = new Authenticator().create(options)
    expect(await refusal(theirs.send('/v1/account/passkeys', made))).toEqual(REFUSED)
    const [passkey] = await theirs.get('/v1/account/passkeys', ownPasskeyList)
    expect((await mine.send(`/v1/account/passkeys/${passkey?.id}/remove`)).status).toBe(404)
  })

  it('NFR-SEC-13 important steps need the passkey of the last 15 minutes', async () => {
    const second = await joined({ kind: 'admin', name: 'Careful' })
    const id = (await second.person())?.id
    await run(sql`UPDATE identity.session SET created_at = created_at - interval '16 minutes'
      WHERE account_id = ${id}`)
    expect(await refusal(second.send('/v1/invitations', { kind: 'patient' }))).toEqual(CONFIRM)
    const stolen = second.cookies.get('__Host-dawa_sid') ?? ''
    expect((await second.confirm()).status).toBe(200)
    expect((await second.send('/v1/invitations', { kind: 'patient' })).status).toBe(201)
    // The token has changed, so an older copy of it is worth nothing.
    const thief = new Browser(server)
    thief.cookies.set('__Host-dawa_sid', stolen)
    expect(await thief.person()).toBeNull()
  })

  it('NFR-SEC-13 the passkey of another person confirms nothing', async () => {
    const [second, stranger] = [await joined({ kind: 'admin', name: 'A' }), await newPatient()]
    Object.assign(second, { phone: stranger.phone })
    expect(await refusal(second.confirm())).toEqual(REFUSED)
  })
})

const staffOf = ({ id }: PharmacyRef): string => `/v1/pharmacies/${id}/staff`
const invitationsOf = (pharmacy: PharmacyRef): string => `${staffOf(pharmacy)}/invitations`
/** Waits until the server closes the stream, whatever news comes before. */
async function untilClosed({ next }: { next: () => Promise<unknown> }): Promise<string> {
  try {
    for (;;) await next()
  } catch (error) {
    return String(error)
  }
}

describe('the staff of a pharmacy', () => {
  it('FR-PHA-030 an owner invites for their own pharmacy, and no second owner', async () => {
    const body = { name: 'New', role: 'pharmacist' }
    expect((await owner.send(invitationsOf(one), body)).status).toBe(201)
    expect(await refusal(owner.send(invitationsOf(two), body))).toEqual(FORBIDDEN)
    const owners = owner.send(invitationsOf(one), { name: 'New', role: 'owner' })
    expect(await refusal(owners)).toEqual(FORBIDDEN)
    const { browser } = await colleague()
    expect(await refusal(browser.send(invitationsOf(one), body))).toEqual(FORBIDDEN)
  })

  it('FR-PHA-032 a removed person is out at once, everywhere, and cannot come back', async () => {
    const { browser, id } = await colleague('Leaver')
    const stream = await openStream(`${server.url}/v1/streams`, browser.headers())
    await stream.next()
    const ended = untilClosed(stream)
    await owner.post(`/v1/pharmacies/${one.id}/staff/${id}/remove`, done)
    expect(await ended).toContain('The stream ended')
    const board = `/v1/pharmacies/${one.id}/broadcasts`
    expect(await refusal(browser.request(board))).toEqual(SIGNED_OUT)
    expect(await refusal(browser.signIn())).toEqual(REFUSED)
    const { members } = await owner.get(`/v1/pharmacies/${one.id}/staff`, staffList)
    expect(members.map(({ accountId }) => accountId)).not.toContain(id)
  })

  it('INV-16 the owner stays while others work there, and nobody removes themselves', async () => {
    const ownerId = (await owner.person())?.id
    await colleague()
    const path = `/v1/pharmacies/${one.id}/staff/${ownerId}`
    expect(await refusal(admin.send(`${path}/remove`))).toEqual({
      status: 409,
      code: 'owner-needed',
    })
    expect(await refusal(owner.send(`${path}/remove`))).toEqual(FORBIDDEN)
    expect(await refusal(owner.send(`${path}/role`, { role: 'assistant' }))).toEqual(FORBIDDEN)
  })

  it('FR-PHA-032 a new role starts at once and needs a new sign-in', async () => {
    const { browser, id } = await colleague()
    const path = `/v1/pharmacies/${one.id}/staff/${id}/role`
    expect(await refusal(owner.send(path, { role: 'owner' }))).toMatchObject({ status: 400 })
    await owner.post(path, done, { role: 'pharmacist' })
    expect(await browser.person()).toBeNull()
    await browser.signIn()
    expect((await browser.person())?.pharmacies).toMatchObject([{ role: 'pharmacist' }])
  })

  it('FR-ACC-025 a lost phone stops working at once, and the person stays the same', async () => {
    const { browser, id } = await colleague('Loser')
    const path = `/v1/pharmacies/${one.id}/staff/${id}/new-device`
    const { code } = await owner.post(path, issuedInvitation)
    expect(await browser.person()).toBeNull()
    expect(await refusal(browser.signIn())).toEqual(REFUSED)
    const phone = new Browser(server)
    expect(await phone.lookUp(code)).toMatchObject({ newDevice: true, name: 'Loser' })
    await phone.join(code)
    expect(await phone.person()).toMatchObject({ id, name: 'Loser' })
  })

  it('a lost phone and a sign-in at the same moment never leave a session behind', async () => {
    const { browser, id } = await colleague('Racer')
    for (let round = 0; round < 6; round += 1) {
      const attempts = Array.from({ length: 3 }, () => browser.another())
      const proofs = await Promise.all(attempts.map(async (each) => each.proof()))
      const [{ code }] = await Promise.all([
        owner.post(`/v1/pharmacies/${one.id}/staff/${id}/new-device`, issuedInvitation),
        ...attempts.map(async (each, index) => each.send('/v1/session', proofs[index])),
      ])
      for (const each of attempts) expect(await each.person()).toBeNull()
      Object.assign(browser, { phone: new Authenticator() })
      await browser.join(code)
    }
  })

  it('a lost phone also beats joining and confirming at the same moment', async () => {
    const { browser, id } = await colleague('Racer')
    const lose = async (): Promise<string> =>
      (await owner.post(`${staffOf(one)}/${id}/new-device`, issuedInvitation)).code
    for (let round = 0; round < 6; round += 1) {
      const options = await browser.post('/v1/session/confirm/options', passkeyOptions)
      const proof = browser.phone.use(options)
      const [first] = await Promise.all([lose(), browser.send('/v1/session/confirm', proof)])
      expect(await browser.person()).toBeNull()

      Object.assign(browser, { phone: new Authenticator() })
      const body = await browser.joinBody(first)
      const [second, joining] = await Promise.all([lose(), browser.send('/v1/join', body)])
      expect([200, 404]).toContain(joining.status)
      expect(await browser.person()).toBeNull()

      Object.assign(browser, { phone: new Authenticator() })
      await browser.join(second)
    }
  })

  it('FR-ACC-019 an administrator needs another one for a new device', async () => {
    const second = await joined({ kind: 'admin', name: 'Other' })
    const own = (await second.person())?.id
    const path = `/v1/administrators/${own}/new-device`
    expect(await refusal(second.send(path))).toEqual(FORBIDDEN)
    expect((await admin.send(path)).status).toBe(201)
    expect(await second.person()).toBeNull()
  })
})

describe('what a lost or removed account has sent out', () => {
  it('FR-ACC-025 an administrator who lost the phone: the invitations stop too', async () => {
    const second = await joined({ kind: 'admin', name: 'Robbed' })
    const sent = await second.invite({ kind: 'admin', name: 'Thief' })
    const other = await admin.invite({ kind: 'patient' })
    const id = (await second.person())?.id
    await admin.post(`/v1/administrators/${id}/new-device`, issuedInvitation)
    const thief = new Browser(server)
    expect(await refusal(thief.send('/v1/join/look-up', { code: sent.code }))).toEqual(INVALID)
    expect((await thief.send('/v1/join/look-up', { code: other.code })).status).toBe(200)
  })

  it('FR-PHA-032 an owner who was removed cannot come back with an old code', async () => {
    const three = (await admin.get('/v1/pharmacies', registeredPharmacyList))[2]
    if (!three) throw new Error('No third pharmacy')
    const invite = { kind: 'staff', role: 'owner', pharmacyId: three.id } as const
    const first = await joined({ ...invite, name: 'Old owner' })
    const sent = await first.inviteStaff(three.id, 'Back door', 'pharmacist')
    await admin.post(`${staffOf(three)}/${(await first.person())?.id}/remove`, done)
    await joined({ ...invite, name: 'New owner' })
    const answer = new Browser(server).send('/v1/join/look-up', { code: sent.code })
    expect(await refusal(answer)).toEqual(INVALID)
  })

  // The embedded database has one connection, so nothing can happen in between there.
  it.runIf(process.env['TEST_DATABASE_URL'])(
    'an invitation that waits while its sender is signed out is refused',
    async () => {
      const second = await joined({ kind: 'admin', name: 'Quick' })
      const id = (await second.person())?.id
      const { promise: waiting, resolve: goOn } = Promise.withResolvers<void>()
      const { promise: locked, resolve: isLocked } = Promise.withResolvers<void>()
      const signingOut = server.database.transaction(async () => {
        await run(sql`SELECT id FROM identity.account WHERE id = ${id} FOR NO KEY UPDATE`)
        isLocked()
        await waiting
        await run(sql`DELETE FROM identity.session WHERE account_id = ${id}`)
      })
      await locked
      const invitation = second.send('/v1/invitations', { kind: 'patient' })
      await expect.poll(stopped).toHaveLength(1).finally(goOn)
      await signingOut
      expect(await refusal(invitation)).toEqual(SIGNED_OUT)
    },
  )

  it('two administrators who replace each other never block each other', async () => {
    const pair = [
      await joined({ kind: 'admin', name: 'A' }),
      await joined({ kind: 'admin', name: 'B' }),
    ]
    const ids = await Promise.all(pair.map(async (each) => (await each.person())?.id))
    const answers = await Promise.all(
      pair.map(async (each, index) => each.send(`/v1/administrators/${ids[1 - index]}/new-device`)),
    )
    // The first one wins, and the second one is already signed out.
    expect(answers.map(({ status }) => status).toSorted()).toEqual([201, 401])
  })
})

describe('invitations from the server', () => {
  it('the command invites an administrator, and nobody can see who is invited', async () => {
    const { code } = await server.app.get(InvitationService).inviteAdministrator('Third')
    const stored = JSON.stringify(await run(sql`SELECT * FROM identity.invitation`))
    expect(stored).not.toContain(code)
    expect(stored).not.toContain(code.replaceAll('-', ''))
    for (const browser of [owner, await newPatient(), new Browser(server)]) {
      const { status } = await browser.request('/v1/invitations')
      expect([401, 403]).toContain(status)
    }
  })
})
