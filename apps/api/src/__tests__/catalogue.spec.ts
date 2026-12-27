import { foundMedicines } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { OfficialList } from '@/modules/catalogue/application/official-list.js'

import { asAdministrator, Patient, refusal, sampleData } from './people.js'
import { startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { FoundMedicines, Medicine } from '@dawa/contracts'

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

async function search(text: string, form = ''): Promise<FoundMedicines> {
  const query = new URLSearchParams({ text, ...(form && { form }) })
  const response = await fetch(`${server.url}/v1/medicines?${query}`, asAdministrator)
  return foundMedicines.parse(await response.json())
}

const names = async (text: string): Promise<string[]> =>
  (await search(text)).medicines.map(({ name }) => name.toLowerCase())

const rows = async (query: ReturnType<typeof sql>): Promise<Record<string, unknown>[]> =>
  ((await server.database.current.execute(query)) as unknown as { rows: Record<string, unknown>[] })
    .rows

/** The reason why PostgreSQL refused a statement. */
async function refused(query: ReturnType<typeof sql>): Promise<string> {
  try {
    await rows(query)
  } catch (error) {
    return (error as { cause: { message: string } }).cause.message
  }
  return 'accepted'
}

const again = async (withUnchecked = true) =>
  server.database.transaction(async () =>
    server.app.get(OfficialList, { strict: false }).import(withUnchecked),
  )

describe('FR-CAT-010 search', () => {
  it.each([
    ['English', 'metformin'],
    ['one wrong letter', 'metfarmin'],
    ['Kurdish', 'مێتفۆرمین'],
    ['Arabic', 'ميتفورمين'],
    ['Arabic with one missing letter', 'ميتفرمين'],
    ['name and strength', 'metformin 500 mg'],
  ])('finds metformin by %s', async (_kind, text) => {
    const [first] = await names(text)
    expect(first).toMatch(/^metformin/u)
  })

  it('finds every word, and says how many there are', async () => {
    const { total, medicines } = await search('amoxicillin clavulanic')
    expect(total).toBeGreaterThan(3)
    for (const { name } of medicines) expect(name).toMatch(/amoxicillin.*clavulanic/iu)
  })

  it('shows a readable part of the list, and only one form when asked', async () => {
    const all = await search('')
    expect(all.total).toBeGreaterThan(3500)
    expect(all.medicines).toHaveLength(50)
    const syrups = await search('', 'syrup')
    expect(new Set(syrups.medicines.map(({ form }) => form))).toEqual(new Set(['syrup']))
    expect(syrups.total).toBeLessThan(all.total)
  })

  it('treats signs as text, and refuses what is too long or unknown', async () => {
    expect((await search("%_'\\")).total).toBe((await search('')).total)
    for (const query of [`text=${'a'.repeat(81)}`, 'form=pen']) {
      const response = await fetch(`${server.url}/v1/medicines?${query}`, asAdministrator)
      expect(await refusal(response)).toEqual({ status: 400, code: 'request-invalid' })
    }
  })
})

describe('FR-CAT-010 names that people know', () => {
  /** What was typed, the first medicine, and the brand by which it was found. */
  it.each([
    ['panadol', /^paracetamol$/u, 'Panadol'],
    ['Panadol Extra', /paracetamol.*caffeine|caffeine.*paracetamol/u, 'Panadol Extra'],
    ['augmentin', /amoxicillin.*clavulanic/u, 'Augmentin'],
    ['ventolin evohaler', /^salbutamol/u, 'Ventolin Evohaler'],
    ['glucophage', /^metformin/u, 'Glucophage'],
    ['glucofage', /^metformin/u, 'Glucophage'],
    ['lipitor 20', /^atorvastatin/u, 'Lipitor'],
    ['nexium', /^esomeprazole/u, 'Nexium'],
    ['plavix', /^clopidogrel/u, 'Plavix'],
    ['humira', /adalimumab/u, 'Humira'],
    ['lasimex', /^furosemide|^frusemide/u, 'Lasimex'],
    ['Cozaar', /^losartan(?!.*thiazide)/u, 'Cozaar'],
    ['cozaar comp', /losartan.*thiazide|thiazide.*losartan/u, 'Cozaar Comp'],
    ['بانادول', /^paracetamol/u, undefined],
    ['بنادول', /^paracetamol/u, undefined],
    ['آبومورفين', /apomorphine/u, undefined],
    ['lepit', /^atorvastatin/u, 'Lipitor'],
    ['كلوبيدوغريل', /^clopidogrel/u, undefined],
    ['دیێنۆجێست', /dienogest/u, undefined],
    ['فاموتيدين', /^famotidine/u, undefined],
  ])('%s', async (text, name, brand) => {
    const { medicines, isControlled } = await search(text)
    expect(isControlled).toBe(false)
    expect(medicines[0]?.name.toLowerCase() ?? '').toMatch(name)
    expect(medicines[0]?.brand).toBe(brand)
  })

  it('H-01 says when names are only similar', async () => {
    expect(await search('glucofage')).toMatchObject({ areSimilar: true })
    expect(await search('glucophage')).toMatchObject({ areSimilar: false })
  })

  it('H-01 leaves insulin brands to a pharmacist', async () => {
    expect((await search('lantus')).medicines).toEqual([])
  })

  it('NFR-SAF-03 stores only checked names where patients are real', async () => {
    await again(false)
    try {
      expect(await rows(sql`SELECT 1 FROM catalogue.product_name WHERE NOT checked`)).toEqual([])
      expect((await search('panadol')).medicines).toEqual([])
      expect((await search('paracetamol')).total).toBeGreaterThan(5)
      expect(await search('xanax')).toMatchObject({ isControlled: true })
    } finally {
      await again()
    }
    expect((await search('panadol')).total).toBeGreaterThan(5)
  })
})

describe('INV-09 controlled and recalled medicines', () => {
  it.each([
    'Xanax',
    'lyrica 75',
    'TRAMADOL 50 mg',
    'solpadeine',
    'tylex',
    'codeine',
    'Valium',
    'paracetamol codeine',
    '10mg diazepam',
    'Tramadol/Paracetamol',
    'cocodamol',
    'nebido',
    'tizanidine',
    'مورفين',
    'ترامادول',
    'ديازيبام',
    'بريغابالين',
    'ليريكا',
    'مۆرفین',
  ])('answers %s with a clear no, and with nothing similar', async (text) => {
    expect(await search(text)).toMatchObject({ isControlled: true, total: 0, medicines: [] })
  })

  it.each(['zanax', 'ativa', 'diazepm', 'valum', 'morphin', 'مورفي', 'كيتامي', 'ليريك'])(
    'shows nothing for %s, which is nearly controlled',
    async (text) => {
      expect(await search(text)).toMatchObject({ total: 0, medicines: [] })
    },
  )

  it('never says no to a medicine that can be asked for', async () => {
    expect(
      await rows(sql`
      SELECT DISTINCT n.name, c.search_key FROM catalogue.product_name n
      JOIN catalogue.product p ON p.id = n.product_id AND NOT p.controlled
      JOIN catalogue.controlled_name c
        ON position(' ' || c.search_key || ' ' IN ' ' || replace(n.search_key, '/', ' ') || ' ') > 0
        OR replace(c.search_key, ' ', '') = replace(n.search_key, ' ', '')`),
    ).toEqual([])
  })

  it.each(['tramadol', 'pregabalin', 'diazepam', 'morphine sulphate', 'fentanyl', 'codeine'])(
    'never finds %s',
    async (text) => {
      expect((await names(text)).filter((name) => name.includes(text))).toEqual([])
    },
  )

  it('refuses a request for one, also when somebody knows its number', async () => {
    const [tramadol] = await rows(
      sql`SELECT id FROM catalogue.product WHERE name = 'Tramadol' AND controlled LIMIT 1`,
    )
    const patient = new Patient(server)
    const response = await patient.send('/v1/requests', { medicineId: tramadol?.['id'], packs: 1 })
    expect(await refusal(response)).toEqual({ status: 404, code: 'not-found' })
  })

  it.each(['controlled = true', "status = 'recalled'"])(
    'the database refuses requests, answers and reservations when %s',
    async (change) => {
      const patient = new Patient(server)
      const waiting = await patient.ask(insulin)
      const offered = await patient.ask(insulin)
      await one.answer('available')
      await rows(
        sql`UPDATE catalogue.product SET ${sql.raw(change)} WHERE id = ${insulin.id}::uuid`,
      )
      try {
        const line = sql`
          WITH r AS (INSERT INTO discovery.request (patient_id, param_version) VALUES (${patient.id}, 1) RETURNING id)
          INSERT INTO discovery.request_line (request_id, product_id, quantity)
          SELECT id, ${insulin.id}::uuid, 1 FROM r`
        expect(await refused(line)).toContain('INV-09')
        const answer = sql`
          INSERT INTO discovery.response (request_id, request_line_id, pharmacy_id, status, quantity)
          SELECT request_id, id, ${one.id}::uuid, 'AVAILABLE', 1
          FROM discovery.request_line WHERE request_id = ${waiting}`
        expect(await refused(answer)).toContain('INV-09')
        const reservation = await patient.send('/v1/reservations', {
          requestId: offered,
          pharmacyId: one.id,
        })
        expect(await refusal(reservation)).toEqual({ status: 409, code: 'not-offered' })
      } finally {
        await rows(sql`
          UPDATE catalogue.product SET controlled = false, status = 'active'
          WHERE id = ${insulin.id}::uuid`)
      }
    },
  )
})

describe('FR-CAT-004 import', () => {
  it('changes nothing the second time', async () => {
    expect(await again()).toMatchObject({ added: 0, changed: 0, hidden: 0 })
  })

  it('repairs a wrong mark, hides what is gone, and never ends a recall', async () => {
    await rows(sql`UPDATE catalogue.product SET controlled = false WHERE name = 'Tramadol'`)
    await rows(sql`UPDATE catalogue.product SET status = 'recalled' WHERE id = ${insulin.id}::uuid`)
    await rows(sql`
      INSERT INTO catalogue.product
        (code, name, strength, route, official_form, form, source, controlled, status)
      VALUES ('X', 'Not on the list', '1mg', 'Oral', 'Tablet', 'tablet', 'test', false, 'active')`)
    const { added, changed, hidden } = await again()
    expect({ added, hidden }).toEqual({ added: 0, hidden: 1 })
    expect(changed).toBeGreaterThan(0)
    expect(
      await rows(sql`
      SELECT status FROM catalogue.product
      WHERE id = ${insulin.id}::uuid OR name = 'Not on the list' ORDER BY status`),
    ).toEqual([{ status: 'hidden' }, { status: 'recalled' }])
    expect(
      await rows(sql`
      SELECT 1 FROM catalogue.product WHERE name = 'Tramadol' AND NOT controlled`),
    ).toEqual([])
  })
})
