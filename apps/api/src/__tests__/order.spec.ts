import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

import {
  foundMedicines,
  KEY_HEADER,
  patientRequestList,
  registeredPharmacyList,
  problem,
} from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'

import { SubmitRequestHandler } from '@/modules/discovery/application/commands/submit-request.handler.js'

import { Browser, firstAdministrator } from './browser.js'
import { startServer } from './server.js'

import type { TestServer } from './server.js'

let server: TestServer
let admin: Browser
let patient: Browser
let assistant: Browser

beforeAll(async () => {
  // Not the demo, because the demo has no limits.
  server = await startServer(undefined, undefined, { port: 4000, trustedProxies: 1 })
  admin = await firstAdministrator(server)
  const [pharmacy] = await admin.get('/v1/pharmacies', registeredPharmacyList)
  const pharmacyId = pharmacy?.id ?? ''
  const joinAs = async (invitation: Parameters<Browser['invite']>[0]): Promise<Browser> =>
    new Browser(server).join((await admin.invite(invitation)).code)
  patient = await joinAs({ kind: 'patient' })
  await joinAs({ kind: 'staff', name: 'Owner', role: 'owner', pharmacyId })
  assistant = await joinAs({ kind: 'staff', name: 'Assistant', role: 'assistant', pharmacyId })
})
afterAll(async () => server.stop())

const JSON_TYPE = { 'content-type': 'application/json' }
const FOREIGN = { 'origin': 'https://evil.example', 'sec-fetch-site': 'cross-site' }

/** Such as `403 forbidden`. A missing key and a wrong shape have the same code, so it says which. */
async function refusal(
  browser: Browser,
  path: string,
  headers: Record<string, string>,
  body: string,
): Promise<string> {
  const response = await browser.request(path, { method: 'POST', headers, body })
  const { status, code, detail = '' } = problem.parse(await response.json())
  return `${status} ${code}${detail.includes(KEY_HEADER) ? ' (key)' : ''}`
}

/** Each step of the table in the guide that can refuse, in its order. */
const GUIDE = readFileSync(new URL('../../../../docs/guides/api.md', import.meta.url), 'utf8')
const [, order = ''] = GUIDE.split('\n## The order\n')
const STEPS = (order.split('\n## ')[0] ?? '')
  .split('\n')
  .filter((line) => /^\| \d/u.test(line))
  .map((line) => (line.split('|')[3] ?? '').replaceAll('`', '').trim())

it('docs/guides/api.md says the order that these tests prove', () => {
  expect(STEPS).toEqual([
    '400 request-invalid',
    '403 forbidden',
    '415 request-invalid',
    '400 request-invalid',
    '429 too-many-tries',
    '401 signed-out',
    '403 forbidden',
    '403 confirm-first',
    '400 request-invalid',
    '422 key-used',
    '400 request-invalid',
    '404 not-found',
    '500 unexpected',
  ])
})

it('docs/guides/api.md a request is checked in this order', async () => {
  const path = '/v1/requests'
  const key = { [KEY_HEADER]: randomUUID() }
  const stranger = new Browser(server)
  // Everything is wrong. Each line corrects one thing, and the next check speaks.
  expect([
    await refusal(stranger, `${path}/%zz`, FOREIGN, 'no'),
    await refusal(stranger, path, FOREIGN, 'no'),
    await refusal(stranger, path, { 'content-type': 'text/plain' }, 'no'),
    await refusal(stranger, path, JSON_TYPE, 'no'),
    await refusal(stranger, path, JSON_TYPE, '{}'),
    await refusal(assistant, path, JSON_TYPE, '{}'),
    await refusal(patient, path, JSON_TYPE, '{}'),
    await refusal(patient, path, { ...JSON_TYPE, ...key }, '{}'),
    await refusal(patient, path, { ...JSON_TYPE, ...key }, JSON.stringify(unknownMedicine())),
  ]).toEqual([
    '400 request-invalid',
    '403 forbidden',
    '415 request-invalid',
    '400 request-invalid',
    '401 signed-out',
    '403 forbidden',
    '400 request-invalid (key)',
    '400 request-invalid',
    '404 not-found',
  ])
})

const unknownMedicine = () => ({ lines: [{ medicineId: randomUUID(), packs: 1 }] })

it('docs/guides/api.md the passkey is asked for after the permission and before the shape', async () => {
  const path = '/v1/invitations'
  expect(await refusal(admin, path, JSON_TYPE, '{}')).toBe('400 request-invalid')
  await server.database.current.execute(sql`
    UPDATE identity.session SET created_at = created_at - interval '16 minutes'`)
  expect(await refusal(patient, path, JSON_TYPE, '{}')).toBe('403 forbidden')
  expect(await refusal(admin, path, JSON_TYPE, '{}')).toBe('403 confirm-first')
})

it('docs/guides/api.md the limit counts before the sign-in, and only what could be read', async () => {
  const stranger = new Browser(server)
  const path = '/v1/session/confirm'
  for (let tries = 0; tries < 3; tries += 1) {
    expect(await refusal(stranger, path, FOREIGN, '{}')).toBe('403 forbidden')
    expect(await refusal(stranger, path, JSON_TYPE, 'no')).toBe('400 request-invalid')
  }
  const answers = []
  for (let tries = 0; tries < 101; tries += 1) {
    answers.push(await refusal(stranger, path, JSON_TYPE, '{}'))
  }
  expect(new Set(answers.slice(0, 100))).toEqual(new Set(['401 signed-out']))
  expect(answers.at(-1)).toBe('429 too-many-tries')
  expect(await refusal(stranger, path, JSON_TYPE, 'no')).toBe('400 request-invalid')
})

it('docs/guides/api.md an answer is checked after the work was saved', async () => {
  const submit = server.app.get(SubmitRequestHandler, { strict: false })
  const { medicines } = await patient.get('/v1/medicines?text=paracetamol', foundMedicines)
  const body = JSON.stringify({ lines: [{ medicineId: medicines[0]?.id, packs: 1 }] })
  const headers = { ...JSON_TYPE, [KEY_HEADER]: randomUUID() }
  const real = submit.execute.bind(submit)
  const careless = vi.spyOn(submit, 'execute').mockImplementation(async (...asked) => {
    await real(...asked)
    return 'not an ID'
  })
  expect(await refusal(patient, '/v1/requests', headers, body)).toBe('500 unexpected')
  careless.mockRestore()
  expect(await patient.get('/v1/requests', patientRequestList)).toHaveLength(1)
  // The key is used now, which counts before the shape.
  expect(await refusal(patient, '/v1/requests', headers, '{}')).toBe('422 key-used')
})
