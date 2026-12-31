import { foundMedicines, medicineDetails } from '@dawa/contracts'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { OfficialList } from '@/modules/catalogue/application/ports/official-list.js'

import { asAdministrator, Patient, refusal, sampleData } from './people.js'
import { startServer } from './server.js'

import type { Pharmacy } from './people.js'
import type { TestServer } from './server.js'
import type { FoundMedicines, Medicine, MedicineDetails } from '@dawa/contracts'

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
    expect(total).toBe(medicines.length)
    expect(medicines[0]?.lines).toBeGreaterThan(3)
    for (const { name } of medicines) expect(name).toMatch(/amoxicillin.*clavulanic/iu)
  })

  it('shows a readable part of what fits, and only one form when asked', async () => {
    const all = await search('sodium')
    expect(all.total).toBeGreaterThan(50)
    expect(all.medicines).toHaveLength(50)
    const injections = await search('sodium', 'injection')
    expect(new Set(injections.medicines.flatMap(({ forms }) => forms))).toEqual(
      new Set(['injection']),
    )
    expect(injections.total).toBeLessThan(all.total)
  })

  it('finds nothing before anything is typed', async () => {
    expect(await search('')).toMatchObject({ total: 0, medicines: [], isControlled: false })
  })

  it('treats signs as text, and refuses what is too long or unknown', async () => {
    expect((await search("%_'\\")).total).toBe(0)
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
    expect((await search('panadol')).total).toBeGreaterThan(2)
  })
})

const page = async (id = ''): Promise<Response> =>
  fetch(`${server.url}/v1/medicines/${id}`, asAdministrator)
const details = async (id?: string): Promise<MedicineDetails> =>
  medicineDetails.parse(await (await page(id)).json())
/** The page of the first medicine that a search finds. */
const detailsOf = async (text: string): Promise<MedicineDetails> =>
  details((await search(text)).medicines[0]?.id)

describe('FR-CAT-012 one row for each medicine and brand, and a page with its strengths', () => {
  it('puts all strengths and forms of a medicine together', async () => {
    const [first] = (await search('paracetamol')).medicines
    expect(first).toMatchObject({ title: 'Paracetamol' })
    expect(first?.lines).toBeGreaterThan(5)
    expect(first?.forms).toEqual(expect.arrayContaining(['tablet', 'syrup', 'suppository']))
  })

  it('the page has every line of the medicine, also one with the strength in its name', async () => {
    const { title, lines, names: others, areNamesChecked } = await detailsOf('omeprazole')
    expect(title).toBe('Omeprazole')
    const stored = await rows(sql`
      SELECT id FROM catalogue.product
      WHERE name ~* '^omeprazole( \\d+ ?mg)?$' AND status = 'active'`)
    expect(lines.map(({ id }) => id)).toEqual(expect.arrayContaining(stored.map(({ id }) => id)))
    expect(others.length).toBeGreaterThan(0)
    expect(areNamesChecked).toBe(false)
  })

  it.each([
    ['insulin degludec', /liraglutide/iu],
    ['insulin glargine', /lixisenatide/iu],
    ['rosuvastatin', /ezetimibe/iu],
    ['haloperidol', /decanoate/iu],
    ['paracetamol', /caffeine|codeine|ibuprofen/iu],
  ])('H-01 the page of %s has no line with another substance', async (text, other) => {
    const { lines } = await detailsOf(text)
    expect(lines.length).toBeGreaterThan(0)
    expect(lines.filter(({ name, strength }) => other.test(`${name} ${strength}`))).toEqual([])
  })

  it('gives each brand its own row, and says on the page which lines have it', async () => {
    const { medicines } = await search('panadol')
    const brands = medicines.map(({ brand }) => brand)
    expect(brands[0]).toBe('Panadol')
    expect(new Set(brands).size).toBeGreaterThan(2)
    const { lines } = await details(medicines[0]?.id)
    const ofBrand = lines.filter((line) => line.brands.includes('Panadol'))
    expect(ofBrand.length).toBeGreaterThan(0)
    expect(ofBrand.length).toBeLessThan(lines.length)
  })

  it('H-01 has no brand for children above the strengths for adults', async () => {
    const { lines } = await detailsOf('panadol baby')
    expect(lines.length).toBeGreaterThan(5)
    expect(lines.flatMap(({ brands }) => brands).filter((name) => /baby/iu.test(name))).toEqual([])
  })

  it('H-01 says of a mixture what is in it, not that it is called so', async () => {
    const mixture = (await search('ميتفورمين')).medicines.find(({ title }) => title.includes('+'))
    expect(mixture).toMatchObject({ ingredient: expect.stringMatching(/\p{Script=Arabic}/u) })
    expect(mixture?.knownAs).toBeUndefined()
    const { names: whole, ingredientNames } = await details(mixture?.id)
    expect(whole).toEqual([])
    expect(ingredientNames.length).toBeGreaterThan(0)
    // A brand in Kurdish letters, so it belongs to the plain medicine only.
    for (const { title } of (await search('پانادۆڵ')).medicines) expect(title).not.toContain('+')
  })

  it('says which Arabic name was found', async () => {
    const [first] = (await search('ميتفورمين')).medicines
    expect(first?.knownAs).toMatch(/\p{Script=Arabic}/u)
  })

  it.each(['controlled = true', "status = 'recalled'", "status = 'hidden'"])(
    'INV-09 has no page and no line for one with %s',
    async (change) => {
      const [found] = (await search('paracetamol')).medicines
      const [gone, other] = (await details(found?.id)).lines
      await rows(sql`
        UPDATE catalogue.product SET ${sql.raw(change)} WHERE id = ${gone?.id}::uuid`)
      try {
        expect(await refusal(await page(gone?.id))).toEqual({
          status: 404,
          code: 'not-found',
        })
        expect((await details(other?.id)).lines.map(({ id }) => id)).not.toContain(gone?.id)
      } finally {
        await rows(sql`
          UPDATE catalogue.product SET controlled = false, status = 'active'
          WHERE id = ${gone?.id}::uuid`)
      }
    },
  )

  it('answers an unknown ID in the same way', async () => {
    const response = await page('00000000-0000-4000-8000-000000000000')
    expect(await refusal(response)).toEqual({ status: 404, code: 'not-found' })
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
    const response = await patient.send('/v1/requests', {
      lines: [{ medicineId: tramadol?.['id'], packs: 1 }],
    })
    expect(await refusal(response)).toEqual({ status: 404, code: 'not-found' })
  })

  it.each(['controlled = true', "status = 'recalled'"])(
    'the database refuses requests, answers and reservations when %s',
    async (change) => {
      const patient = new Patient(server)
      const waiting = await patient.ask(insulin)
      await patient.longAgo()
      const offered = await patient.ask(insulin)
      await one.answer('available')
      await rows(
        sql`UPDATE catalogue.product SET ${sql.raw(change)} WHERE id = ${insulin.id}::uuid`,
      )
      try {
        const line = sql`
          WITH r AS (INSERT INTO discovery.request (patient_id, param_version, public_ref) VALUES (${patient.id}, 1, 'R-AAAAA') RETURNING id)
          INSERT INTO discovery.request_line (request_id, position, product_id, quantity)
          SELECT id, 1, ${insulin.id}::uuid, 1 FROM r`
        expect(await refused(line)).toContain('INV-09')
        const answer = sql`
          INSERT INTO discovery.response (request_id, request_line_id, pharmacy_id, status, product_id, quantity)
          SELECT request_id, id, ${one.id}::uuid, 'AVAILABLE', product_id, 1
          FROM discovery.request_line WHERE request_id = ${waiting}`
        expect(await refused(answer)).toContain('INV-09')
        const reservation = await patient.tryToReserve(offered, one)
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
        (code, name, strength, route, official_form, form, source, controlled, status, family, title)
      VALUES ('X', 'Not on the list', '1mg', 'Oral', 'Tablet', 'tablet', 'test', false, 'active',
        '= x', 'X')`)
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
