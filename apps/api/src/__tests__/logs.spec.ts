import { randomUUID } from 'node:crypto'

import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { RequestViews } from '@/modules/discovery/application/queries/request-views.js'

import { Patient, sampleData } from './people.js'
import { startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

const written: string[] = []
const lines = (): Record<string, unknown>[] =>
  written.map((line) => JSON.parse(line) as Record<string, unknown>)

let server: TestServer
let insulin: Medicine
let one: Pharmacy
let patient: Patient

beforeAll(async () => {
  server = await startServer(undefined, undefined, {
    demo: true,
    logLevel: 'info',
    logTo: { write: (line) => void written.push(line) },
  })
  const { medicines, pharmacies } = await sampleData(server)
  insulin = medicines[0] as Medicine
  ;[one] = pharmacies
  patient = new Patient(server)
  written.length = 0
})
afterAll(async () => server.stop())

describe('logs', () => {
  it('NFR-OBS-06 NFR-PRIV-04 never holds who, what, where or a code', async () => {
    const requestId = await patient.ask(insulin)
    await one.answer('available')
    const id = await patient.reserve(requestId, one)
    await one.setAside(id)
    const code = (await patient.reservations())[0]?.pickupCode ?? ''
    await patient.read(`/v1/medicines?text=${encodeURIComponent(insulin.name)}`)
    await one.read(`/v1/pharmacies/${one.id}/${randomUUID()}`)
    await one.lookUp(code)

    // An error of the database, whose text holds the values of the query.
    const views = server.app.get(RequestViews, { strict: false })
    const broken = vi.spyOn(views, 'listForPatient').mockImplementation(async (patientId) => {
      await server.database.current.execute(sql`SELECT ${`${patientId} ${insulin.name}`}::uuid`)
      return []
    })
    const answer = JSON.parse(await patient.read('/v1/requests')) as { instance: string }
    broken.mockRestore()
    await vi.waitFor(() => expect(written.join('')).toContain('"status":500'))

    const all = written.join('')
    expect(code).not.toBe('')
    const secrets = { code, medicine: insulin.name, medicineId: insulin.id, patient: patient.id }
    for (const secret of Object.values({ ...secrets, pharmacy: one.id, phone: '+964' })) {
      expect(all).not.toContain(secret)
    }

    const failure = lines().find(({ level }) => level === 'error')
    expect(failure).toMatchObject({
      service: 'api',
      module: 'Errors',
      msg: 'Unexpected error',
      err: { code: '22P02' },
    })
    // The number that the person can tell us.
    expect(answer.instance).toBe(`urn:uuid:${String(failure?.['correlationId'])}`)
  })

  it('NFR-OBS-01 writes one line for each answer, and who only as a pseudonym', async () => {
    written.length = 0
    const other = new Patient(server)
    await patient.requests()
    await patient.requests()
    await other.requests()
    await vi.waitFor(() => expect(written).toHaveLength(3))
    const [first, second, third] = lines()
    expect(Object.keys(first ?? {}).toSorted()).toEqual([
      'actor',
      'correlationId',
      'durationMs',
      'level',
      'method',
      'module',
      'msg',
      'route',
      'service',
      'status',
      'time',
    ])
    expect(first).toMatchObject({
      level: 'info',
      method: 'GET',
      route: '/v1/requests',
      status: 200,
    })
    expect(first?.['actor']).toBe(second?.['actor'])
    expect(first?.['actor']).not.toBe(third?.['actor'])
    expect(first?.['correlationId']).not.toBe(second?.['correlationId'])
  })
})
