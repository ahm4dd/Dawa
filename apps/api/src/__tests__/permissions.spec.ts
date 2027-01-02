import { capability, registeredPharmacyList } from '@dawa/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { Browser, firstAdministrator } from './browser.js'
import { routesOf } from './routes.js'
import { startServer } from './server.js'

import type { Route } from './routes.js'
import type { TestServer } from './server.js'
import type { Capability } from '@dawa/contracts'

/**
 * SRS §5.13, written a second time by hand: a change to the matrix in the code has to be made
 * here too. `own` means only at the own pharmacy.
 */
const EXPECTED: Record<Capability, Partial<Record<Role, 'all' | 'own'>>> = {
  'account.manage': {
    patient: 'all',
    assistant: 'all',
    pharmacist: 'all',
    owner: 'all',
    admin: 'all',
  },
  'medicines.search': {
    patient: 'all',
    assistant: 'all',
    pharmacist: 'all',
    owner: 'all',
    admin: 'all',
  },
  'requests.manage': { patient: 'all' },
  'alerts.manage': { assistant: 'all', pharmacist: 'all', owner: 'all' },
  'live.listen': { patient: 'all', assistant: 'all', pharmacist: 'all', owner: 'all' },
  'pharmacy.serve': { assistant: 'own', pharmacist: 'own', owner: 'own' },
  'pharmacy.pause': { assistant: 'own', pharmacist: 'own', owner: 'own' },
  'pharmacy.edit': { owner: 'own' },
  'metrics.view': { pharmacist: 'own', owner: 'own', admin: 'all' },
  'staff.manage': { owner: 'own', admin: 'all' },
  'pharmacies.list': { admin: 'all' },
  'pharmacies.decide': { admin: 'all' },
  'people.invite': { admin: 'all' },
  'parameters.manage': { admin: 'all' },
  'catalogue.manage': { admin: 'all' },
  'recalls.manage': { admin: 'all' },
}
/** Everything that works without a sign-in. A new one has to be added here on purpose. */
const PUBLIC = [
  'GET /health/live',
  'GET /health/ready',
  'GET /v1/session',
  'POST /v1/alerts/receipts',
  'POST /v1/join',
  'POST /v1/join/look-up',
  'POST /v1/join/options',
  'POST /v1/session',
  'POST /v1/session/options',
]
const ROLES = ['patient', 'assistant', 'pharmacist', 'owner', 'admin'] as const
type Role = (typeof ROLES)[number]

let server: TestServer
let routes: Route[]
const people = new Map<Role, Browser>()
let own = ''
let foreign = ''

beforeAll(async () => {
  server = await startServer(undefined, undefined, {
    port: 4000,
    trustedProxies: 1,
    // During the study, `numbers.spec.ts` shows that nobody of a pharmacy may see them.
    showsOwnNumbers: true,
  })
  routes = routesOf(server)
  const admin = await firstAdministrator(server)
  const [first, second] = await admin.get('/v1/pharmacies', registeredPharmacyList)
  own = first?.id ?? ''
  foreign = second?.id ?? ''
  people.set('admin', admin)
  people.set(
    'patient',
    await new Browser(server).join((await admin.invite({ kind: 'patient' })).code),
  )
  for (const role of ['owner', 'pharmacist', 'assistant'] as const) {
    const invitation = await admin.invite({ kind: 'staff', name: role, role, pharmacyId: own })
    people.set(role, await new Browser(server).join(invitation.code))
  }
})
afterAll(async () => server.stop())

const NOTHING = '00000000-0000-4000-8000-000000000000'
/** With IDs that do not exist, so that what is allowed changes nothing. */
const address = (path: string, pharmacyId: string): string =>
  path.replace(':pharmacyId', pharmacyId).replaceAll(/:\w+/gu, NOTHING)

async function ask(browser: Browser, { method, path }: Route, pharmacyId: string): Promise<string> {
  const abort = new AbortController()
  const response = await browser.request(address(path, pharmacyId), {
    method,
    signal: abort.signal,
    ...(method === 'POST' && { headers: { 'content-type': 'application/json' }, body: '{}' }),
  })
  const isStream = response.headers.get('content-type')?.includes('event-stream')
  const { code = 'ok' } = isStream ? {} : ((await response.json()) as { code?: string })
  abort.abort()
  return code
}

describe('SRS §5.13 the permission matrix', () => {
  it('every route says who may use it, and only these need no sign-in', () => {
    const open = routes.filter((route) => !route.capability).map(({ name }) => name)
    expect(open.toSorted()).toEqual(PUBLIC)
    expect(routes.length).toBeGreaterThan(40)
    const used = new Set(routes.map((route) => route.capability))
    for (const each of capability.options) expect(used).toContain(each)
  })

  it('FF-03 nobody without a sign-in gets further', async () => {
    const stranger = new Browser(server)
    for (const route of routes.filter((each) => each.capability)) {
      expect([route.name, await ask(stranger, route, own)]).toEqual([route.name, 'signed-out'])
    }
  })

  it.each(ROLES)('%s: every route, at the own and at another pharmacy', async (role) => {
    const browser = people.get(role)
    if (!browser) throw new Error(role)
    // These end the session that the test needs.
    const ends = new Set(['POST /v1/session/end', 'POST /v1/session/end-everywhere'])
    for (const route of routes) {
      if (!route.capability || ends.has(route.name)) continue
      const reach = EXPECTED[route.capability][role]
      for (const [place, pharmacyId] of Object.entries({ own, foreign })) {
        // What has no pharmacy in its address is about all of them.
        const isOwn = place === 'own' && route.path.includes(':pharmacyId')
        const isAllowed = reach === 'all' || (reach === 'own' && isOwn)
        const answer = await ask(browser, route, pharmacyId)
        const label = `${role} ${route.name} (${place})`
        expect([label, answer === 'forbidden']).toEqual([label, !isAllowed])
        expect([label, answer]).not.toEqual([label, 'signed-out'])
        expect([label, answer]).not.toEqual([label, 'unexpected'])
      }
    }
  })
})

describe('production', () => {
  it('has no demo, and no way to say who one is', async () => {
    expect(routes.some(({ path }) => path.includes('demo'))).toBe(false)
    const liar = new Browser(server, { 'x-demo-as': 'admin' })
    expect(await liar.person()).toBeNull()
    expect((await liar.request('/v1/invitations')).status).toBe(401)
  })
})
