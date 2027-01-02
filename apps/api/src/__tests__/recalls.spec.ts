import { randomUUID } from 'node:crypto'

import { foundMedicines, medicineDetails, recalls } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { ListImport } from '@/modules/catalogue/application/services/list-import.js'

import { asAdministrator, asking, Patient, refusal, sampleData } from './people.js'
import { bySystem, startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { Medicine, RecordRecallBody } from '@dawa/contracts'
import type { SQL } from 'drizzle-orm'

const NOTICE = {
  brand: null,
  batch: null,
  authority: 'Ministry of Health',
  reference: '12/2027',
  issuedOn: '2026-12-30',
}

let server: TestServer
let medicine: Medicine
let other: Medicine
let one: Pharmacy

const rowsOf = async <T>(query: SQL): Promise<T[]> =>
  ((await server.database.current.execute(query)) as unknown as { rows: T[] }).rows
const run = async (query: SQL): Promise<unknown> =>
  bySystem(server, async () => server.database.current.execute(query))

const read = async (path: string): Promise<unknown> =>
  (await fetch(`${server.url}${path}`, asAdministrator)).json()
const list = async () => recalls.parse(await read('/v1/recalls'))
const send = async (path: string, body: object = {}): Promise<Response> =>
  fetch(`${server.url}${path}`, {
    method: 'POST',
    headers: {
      ...asAdministrator.headers,
      'content-type': 'application/json',
      'idempotency-key': randomUUID(),
    },
    body: JSON.stringify(body),
  })
const record = async (notice: Partial<RecordRecallBody> = {}): Promise<Response> =>
  send('/v1/recalls', { medicineId: medicine.id, ...NOTICE, ...notice })
const end = async (id = ''): Promise<Response> => send(`/v1/recalls/${id}/end`)
const status = async (): Promise<unknown> => {
  const [row] = await rowsOf<{ status: string }>(
    sql`SELECT status FROM catalogue.product WHERE id = ${medicine.id}`,
  )
  return row?.status
}
const details = async () => medicineDetails.parse(await read(`/v1/medicines/${medicine.id}`))
const isFound = async (): Promise<boolean> => {
  const query = new URLSearchParams({ text: `${medicine.name} ${medicine.strength}` })
  const { medicines } = foundMedicines.parse(await read(`/v1/medicines?${query}`))
  return medicines.some(({ id }) => id === medicine.id)
}
const broken = (rule: string) => ({
  cause: { message: expect.stringContaining(rule) as string },
})

beforeAll(async () => {
  server = await startServer()
  const data = await sampleData(server)
  ;[medicine, other] = data.medicines as [Medicine, Medicine]
  ;[one] = data.pharmacies
})
beforeEach(async () => {
  await run(sql`TRUNCATE discovery.request, reservation.reservation, catalogue.recall CASCADE`)
  await run(sql`UPDATE catalogue.product SET status = 'active' WHERE id = ${medicine.id}`)
})
afterAll(async () => server.stop())

describe('FR-ADM-042 a recall of all packs', () => {
  it('takes the medicine out of the search and refuses new requests', async () => {
    expect(await isFound()).toBe(true)
    expect((await record()).status).toBe(200)
    expect(await isFound()).toBe(false)
    // A pharmacist who reads a typed name still has to know of it.
    expect(await read('/v1/medicines/recalled')).toMatchObject([
      { id: medicine.id, recalls: [NOTICE] },
    ])
    expect(await refusal(new Patient(server).send('/v1/requests', asking(medicine)))).toEqual({
      status: 404,
      code: 'not-found',
    })
  })

  it('leaves open requests open for their other medicines, with a warning', async () => {
    const patient = new Patient(server)
    const requestId = await patient.ask([medicine, other])
    await record()
    const [request] = await one.board()
    expect(request?.lines.map((line) => line.medicine?.recalls)).toMatchObject([
      [NOTICE],
      undefined,
    ])
    expect(await refusal(one.tryToAnswer(['available', 'available']))).toEqual({
      status: 409,
      code: 'not-offered',
    })
    await one.answer(['unavailable', 'available'])
    await patient.reserve(requestId, one)
    const [seen] = await patient.requests()
    expect(seen?.lines[0]?.medicine?.recalls).toMatchObject([NOTICE])
  })

  it('cannot be asked for by typing its name or a brand, as long as the recall lasts', async () => {
    const patient = new Patient(server)
    // Every line with this name, or a strength that is left would be offered instead.
    const { lines } = await details()
    await run(sql`
      INSERT INTO catalogue.product_name (product_id, name, search_key, kind, language, checked)
      SELECT id, 'Belfomax', 'belfomax', 'brand', 'en', true
      FROM catalogue.product WHERE id = ${medicine.id}`)
    for (const { id } of lines) expect((await record({ medicineId: id })).status).toBe(200)
    for (const name of [medicine.name, 'BELFOMAX', 'Belfomax 500 mg']) {
      expect(await refusal(patient.tryToAskTyped({ name }))).toEqual({
        status: 409,
        code: 'name-recalled',
      })
    }
    const inForce = (await list()).filter(({ endedAt }) => endedAt === null)
    for (const { id } of inForce) await end(id)
    expect(await refusal(patient.tryToAskTyped({ name: 'Belfomax' }))).toEqual({
      status: 409,
      code: 'name-listed',
    })
    await run(sql`DELETE FROM catalogue.product_name WHERE name = 'Belfomax'`)
  })

  it('refuses a reservation of what was offered before', async () => {
    const patient = new Patient(server)
    const requestId = await patient.ask(medicine)
    await one.answer('available')
    expect((await patient.requests())[0]?.offers).toHaveLength(1)
    await record()
    // Nobody sends the patient there, and the pharmacy still counts as one that has answered.
    expect(await patient.requests()).toMatchObject([{ offers: [], progress: { answered: 1 } }])
    expect(await refusal(patient.tryToReserve(requestId, one))).toEqual({
      status: 409,
      code: 'not-offered',
    })
  })

  it('FR-CAT-007 brings the medicine back when it ends, and keeps the recall on record', async () => {
    await record()
    const [recall] = await list()
    expect(recall).toMatchObject({ ...NOTICE, medicine: { id: medicine.id }, endedAt: null })
    expect((await end(recall?.id)).status).toBe(200)
    expect(await isFound()).toBe(true)
    expect(await list()).toMatchObject([{ id: recall?.id, endedAt: expect.any(String) as string }])
    expect(await refusal(end(recall?.id))).toEqual({ status: 409, code: 'wrong-state' })
  })

  it('does not bring back what had left the national list', async () => {
    await run(sql`UPDATE catalogue.product SET status = 'hidden' WHERE id = ${medicine.id}`)
    await record()
    expect(await status()).toBe('recalled')
    const [recall] = await list()
    await end(recall?.id)
    expect(await status()).toBe('hidden')
  })

  it('FR-CAT-004 stays in force when the national list is imported again', async () => {
    await record()
    await server.app.get(ListImport).onApplicationBootstrap()
    expect(await status()).toBe('recalled')
    expect(await list()).toMatchObject([{ endedAt: null }])
  })
})

describe('DR-18 a recall of some packs', () => {
  it.each([
    { batch: 'B12', brand: null },
    { batch: null, brand: 'Zorvaqil' },
    { batch: 'B12', brand: 'Zorvaqil' },
  ])('with %o warns, and the medicine can still be asked for', async (packs) => {
    await record(packs)
    expect(await isFound()).toBe(true)
    expect((await details()).lines.find(({ id }) => id === medicine.id)?.recalls).toMatchObject([
      { ...NOTICE, ...packs },
    ])
    await new Patient(server).ask(medicine)
    const [request] = await one.board()
    expect(request?.lines[0]?.medicine?.recalls).toMatchObject([{ ...NOTICE, ...packs }])
    await one.answer('available')
  })

  it('does not end together with the recall of all packs, and the other way round', async () => {
    await record({ batch: 'B12' })
    await record()
    const all = await list()
    await end(all.find(({ batch }) => batch === 'B12')?.id)
    expect(await status()).toBe('recalled')
    await end(all.find(({ batch }) => batch === null)?.id)
    expect(await status()).toBe('active')
  })

  it('warns no longer after its end', async () => {
    await record({ batch: 'B12' })
    await end((await list())[0]?.id)
    expect((await details()).lines.every((line) => line.recalls === undefined)).toBe(true)
  })
})

describe('FR-ADM-040 recording', () => {
  it('takes the same packs only once, however they are written', async () => {
    const answers = await Promise.all([record(), record()])
    expect(answers.map((answer) => answer.status).toSorted((a, b) => a - b)).toEqual([200, 409])
    expect(await refusal(record())).toEqual({ status: 409, code: 'recalled-already' })
    await record({ batch: 'ab 1', brand: 'Zorvaqil' })
    expect(await refusal(record({ batch: 'AB  ١', brand: 'ZORVAQIL' }))).toEqual({
      status: 409,
      code: 'recalled-already',
    })
  })

  it('can be recorded again after its end', async () => {
    await record()
    await end((await list())[0]?.id)
    expect((await record()).status).toBe(200)
  })

  it('refuses a later day, and takes today in Baghdad', async () => {
    const [days] = await rowsOf<{ today: string; tomorrow: string }>(
      sql`SELECT pharmacy.today()::text AS today, (pharmacy.today() + 1)::text AS tomorrow`,
    )
    expect(await refusal(record({ issuedOn: days?.tomorrow ?? '' }))).toEqual({
      status: 400,
      code: 'request-invalid',
    })
    expect((await record({ issuedOn: days?.today ?? '' })).status).toBe(200)
  })

  it('INV-09 knows no controlled medicine', async () => {
    const [controlled] = await rowsOf<{ id: string }>(
      sql`SELECT id FROM catalogue.product WHERE controlled LIMIT 1`,
    )
    expect(await refusal(record({ medicineId: controlled?.id ?? '' }))).toEqual({
      status: 404,
      code: 'not-found',
    })
    expect(await refusal(end(randomUUID()))).toEqual({ status: 404, code: 'not-found' })
  })

  it('FR-AUD-001 writes down who recorded and who ended it', async () => {
    await record({ batch: 'B12' })
    const [recall] = await list()
    await end(recall?.id)
    const records = await rowsOf<Record<string, unknown>>(sql`
      SELECT action, actor_type, actor_id IS NOT NULL AS somebody, after
      FROM audit.record WHERE entity_type = 'recall' AND entity_id = ${recall?.id}
      ORDER BY seq`)
    expect(records).toMatchObject([
      {
        action: 'created',
        actor_type: 'admin',
        somebody: true,
        after: { product_id: medicine.id, batch: 'B12', reference: NOTICE.reference },
      },
      { action: 'changed', actor_type: 'admin', somebody: true },
    ])
  })

  it('the database changes nothing in it but its end, and deletes none', async () => {
    await record({ batch: 'B12' })
    await expect(run(sql`UPDATE catalogue.recall SET batch = 'B13'`)).rejects.toMatchObject(
      broken('FR-ADM-040'),
    )
    await expect(run(sql`DELETE FROM catalogue.recall`)).rejects.toMatchObject(broken('FR-ADM-040'))
    await end((await list())[0]?.id)
    await expect(
      run(sql`UPDATE catalogue.recall SET ended_at = NULL, ended_by = NULL`),
    ).rejects.toMatchObject(broken('FR-ADM-040'))
  })

  it('belongs to administrators', async () => {
    const patient = new Patient(server)
    expect(
      await refusal(patient.send('/v1/recalls', { medicineId: medicine.id, ...NOTICE })),
    ).toEqual({ status: 403, code: 'forbidden' })
  })
})
