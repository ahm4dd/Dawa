import { passkeyOptions, signedIn } from '@dawa/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { InvitationService } from '@/modules/identity/index.js'

import { Authenticator } from './authenticator.js'
import { ACCEPTED } from './browser.js'
import { startServer } from './server.js'

import type { TestServer } from './server.js'

const ORIGINS = {
  patient: 'https://app.dawa.example',
  staff: 'https://staff.dawa.example',
  admin: 'https://admin.dawa.example',
}
const FOREIGN = { 'origin': 'https://evil.example', 'sec-fetch-site': 'cross-site' }
const LONG = 'a'.repeat(200)
let server: TestServer
beforeAll(async () => {
  server = await startServer(undefined, undefined, {
    production: true,
    origins: ORIGINS,
    passkeyDomain: 'dawa.example',
    trustedProxies: 1,
  })
})
afterAll(async () => server.stop())

interface Sent {
  readonly url: string
  readonly origin: string
  readonly cookie?: string
  readonly body?: unknown
  readonly headers?: Record<string, string>
}
/** As it arrives from the proxy, which ends HTTPS. */
async function send({ url, origin, cookie, body, headers = {} }: Sent) {
  const answer = await server.app.inject({
    method: body === undefined ? 'GET' : 'POST',
    url,
    headers: {
      'host': new URL(origin).host,
      'x-forwarded-for': '203.0.113.7',
      'x-forwarded-proto': 'https',
      ...(body !== undefined && { origin, 'content-type': 'application/json' }),
      ...(cookie && { cookie }),
      ...headers,
    },
    ...(body !== undefined && { payload: JSON.stringify(body) }),
  })
  const [given = ''] = [answer.headers['set-cookie'] ?? []].flat().map((line) => line.split(';')[0])
  const cookies = [answer.headers['set-cookie'] ?? []].flat().map((line) => line.split(';')[0])
  return {
    status: answer.statusCode,
    headers: answer.headers,
    body: answer.json(),
    given,
    cookies: cookies.join('; '),
  }
}

async function guess(address: string): Promise<number> {
  const answer = await send({
    url: '/v1/join/look-up',
    origin: ORIGINS.patient,
    body: { code: 'AAAA-BBBB-CCCC' },
    headers: { 'x-forwarded-for': address },
  })
  return answer.status
}

describe('ADR-0009 in production each group has its own address', () => {
  it('an administrator joins and works only at the address of administrators', async () => {
    const { code } = await server.app.get(InvitationService).inviteAdministrator('First')
    const phone = new Authenticator(ORIGINS.admin, 'dawa.example')
    const joinAt = async (origin: string) => {
      const options = await send({ url: '/v1/join/options', origin, body: { code } })
      const passkey = phone.create(passkeyOptions.parse(options.body), { origin })
      const body = { code, isAdult: false, accepted: ACCEPTED, passkey }
      return send({ url: '/v1/join', origin, cookie: options.cookies, body })
    }
    expect(await joinAt(ORIGINS.patient)).toMatchObject({
      status: 403,
      body: { code: 'wrong-address' },
    })
    // The invitation was not used up by that.
    const { status, cookies } = await joinAt(ORIGINS.admin)
    expect(status).toBe(200)

    const who = async (origin: string) =>
      signedIn.parse((await send({ url: '/v1/session', origin, cookie: cookies })).body).person
    expect(await who(ORIGINS.admin)).toMatchObject({ kind: 'admin' })
    expect(await who(ORIGINS.staff)).toBeNull()
    expect(await who(ORIGINS.patient)).toBeNull()

    const invite = { url: '/v1/invitations', cookie: cookies, body: { kind: 'patient' } }
    const made = await send({ ...invite, origin: ORIGINS.admin })
    expect(made.status).toBe(201)
    expect(made.body).toMatchObject({
      link: expect.stringMatching(/^https:\/\/app\.dawa\.example\/join#/u),
    })
    // The neighbour is the same site for a browser, so the cookie alone would not stop it.
    const headers = { 'origin': ORIGINS.patient, 'sec-fetch-site': 'same-site' }
    expect((await send({ ...invite, origin: ORIGINS.admin, headers })).status).toBe(403)

    const start = await send({ url: '/v1/session/options', origin: ORIGINS.staff, body: {} })
    const proof = phone.use(passkeyOptions.parse(start.body), { origin: ORIGINS.staff })
    const attempt = { url: '/v1/session', cookie: start.cookies, body: proof }
    expect(await send({ ...attempt, origin: ORIGINS.staff })).toMatchObject({
      status: 403,
      body: { code: 'wrong-address' },
      given: expect.not.stringContaining('dawa_sid='),
    })
  })

  it('has no demo, no invented pharmacies, and does not believe a demo header', async () => {
    const origin = ORIGINS.admin
    const headers = { 'x-demo-as': 'admin' }
    expect((await send({ url: '/v1/session', origin, headers })).body).toEqual({
      demo: false,
      person: null,
    })
    for (const url of ['/v1/demo/pharmacies', '/v1/demo/addresses', '/v1/demo/streams']) {
      expect((await send({ url, origin, headers })).status).toBe(404)
    }
    expect((await send({ url: '/v1/demo/reset', origin, headers, body: {} })).status).toBe(404)
    const { rows } = (await server.database.current.execute(
      'SELECT count(*)::int AS n FROM pharmacy.pharmacy',
    )) as unknown as { rows: unknown[] }
    expect(rows).toEqual([{ n: 0 }])
  })

  it.each([
    ['who is signed in', { url: '/v1/session' }, 200],
    ['a refusal', { url: '/v1/requests' }, 401],
    ['an address that does not exist', { url: '/v1/nothing' }, 404],
    ['another site', { url: '/v1/session/end', body: {}, headers: FOREIGN }, 403],
    ['an address that is not one', { url: '/v1/%zz' }, 400],
    [
      'a part of the address that is too long',
      { url: `/v1/requests/${LONG}/close`, body: {} },
      414,
    ],
  ])('SAD §13.8 the answer has the security headers: %s', async (_name, sent, status) => {
    const answer = await send({ origin: ORIGINS.patient, ...sent })
    expect(answer).toMatchObject({
      status,
      headers: {
        // No browser or proxy keeps it.
        'cache-control': 'no-store',
        'content-security-policy': expect.stringContaining("default-src 'self'"),
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
      },
    })
  })

  it('SAD §13.8 no page can show the app in a frame', async () => {
    const { headers } = await send({ url: '/v1/session', origin: ORIGINS.staff })
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
  })

  it('counts attempts for each person behind the proxy, not for the proxy', async () => {
    const statuses = []
    for (let count = 0; count < 101; count += 1) statuses.push(await guess('198.51.100.1'))
    expect(statuses.slice(0, 100).every((status) => status === 404)).toBe(true)
    expect(statuses.at(-1)).toBe(429)
    // Nobody gets around it by inventing an address in front of the real one.
    expect(await guess('10.0.0.1, 198.51.100.1')).toBe(429)
    expect(await guess('198.51.100.2')).toBe(404)
  })
})
