import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { RequestViews } from '@/modules/discovery/application/queries/request-views.js'

import { Patient, refusal, sampleData } from './people.js'
import { routesOf } from './routes.js'
import { startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine } from '@dawa/contracts'

/**
 * Routes whose answer the server does not check yet: sign-in and accounts, which both authors read
 * first (NFR-ORG-12). The live stream has no answer to check.
 */
const NOT_YET =
  /^\w+ \/v1\/(?:session|join|account|invitations|administrators|pharmacies\/:pharmacyId\/staff)(?:\/|$)/u
const STREAMS = ['GET /v1/demo/streams', 'GET /v1/streams']

let server: TestServer
let insulin: Medicine
let one: Pharmacy

beforeAll(async () => {
  server = await startServer()
  const { medicines, pharmacies } = await sampleData(server)
  insulin = medicines[0] as Medicine
  ;[one] = pharmacies
})
afterAll(async () => server.stop())

describe('answers', () => {
  it('SAD §11.1 every route says what it answers with', () => {
    const unchecked = routesOf(server)
      .filter(({ name, isChecked }) => !isChecked && !NOT_YET.test(name))
      .map(({ name }) => name)
    expect(unchecked.toSorted()).toEqual(STREAMS)
  })

  it('SAD §11.1 every route compares what it reads with a shape', () => {
    const unchecked = routesOf(server).filter(({ uncheckedInput }) => uncheckedInput.length > 0)
    expect(unchecked).toEqual([])
  })

  it('INV-03 an answer with something about the patient does not leave the server', async () => {
    const patient = new Patient(server)
    await patient.ask(insulin)
    const views = server.app.get(RequestViews, { strict: false })
    const entries = await views.listForPharmacy(one.id)
    expect(entries).toHaveLength(1)
    const careless = vi.spyOn(views, 'listForPharmacy').mockResolvedValue(
      entries.map((entry) => ({
        ...entry,
        lines: entry.lines.map((line) => ({ ...line, patientId: patient.id })),
      })),
    )
    const answer = await one.read(`${one.path}/broadcasts`)
    careless.mockRestore()
    expect(answer).not.toContain(patient.id)
    expect(JSON.parse(answer)).toMatchObject({ status: 500, code: 'unexpected' })
    expect(await one.board()).toHaveLength(1)
  })

  it('refuses an ID that is none, a wrong search and an unknown field', async () => {
    const patient = new Patient(server)
    const invalid = { status: 400, code: 'request-invalid' }
    const extra = { lines: [{ medicineId: insulin.id, packs: 1 }], phone: 'x' }
    expect(await refusal(patient.send('/v1/requests/none/close'))).toEqual(invalid)
    expect(await refusal(patient.send('/v1/requests', extra))).toEqual(invalid)
    expect(JSON.parse(await patient.read('/v1/medicines?form=none'))).toMatchObject(invalid)
  })
})
