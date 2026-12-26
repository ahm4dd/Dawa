import { describe, expect, it } from 'vitest'

import { brandOf } from './brand.ts'
import { brandsFromFile, brandsToFile, combine, keepChecks } from './names.ts'
import { readTable } from './purchase-table.ts'
import { brandsInIraq, brandsInIreland } from './registers.ts'

import type { Brand } from './names.ts'
import type { Page } from './purchase-table.ts'
import type { BrandFound } from './registers.ts'

describe('the brand in the name of a product', () => {
  it.each([
    ['Panadol 500 mg Film-Coated Tablets', ['Paracetamol'], 'Panadol'],
    ['Panadol Extra Soluble 500 mg/65 mg', ['Paracetamol', 'Caffeine'], 'Panadol Extra Soluble'],
    ['Forxiga 10 mg film-coated tablets', ['Dapagliflozin'], 'Forxiga'],
    ['Euthyrox 50mcg', ['Levothyroxine'], 'Euthyrox'],
    ['Atorvastatin Krka 10 mg film-coated tablets', ['Atorvastatin'], undefined],
    ['Awa lidocain gel', ['Lidocaine'], undefined],
    ['kovlax- mdi250powder', ['Cefalexin'], undefined],
    ['يقرزلا', ['Vaccine'], undefined],
  ])('%s', (name, substances, brand) => {
    expect(brandOf(name, substances)).toBe(brand)
  })
})

const product = (substances: string, way = 'swallowed', special = '') => ({
  substances,
  way,
  special,
})
const found = (brand: string, ...products: ReturnType<typeof product>[]): BrandFound => ({
  brand,
  said: products.map(({ substances }) => substances).join(' + '),
  products,
})
const never = (): boolean => false
const isCodeine = (said: string): boolean => said.includes('codeine')

describe('putting the sources together', () => {
  it('joins one brand, however it is written', () => {
    const { brands } = combine(
      {
        Iraq: [found('LASIX', product('furosemide'))],
        Ireland: [found('Lasix', product('furosemide'))],
      },
      never,
    )
    expect(brands).toMatchObject([{ brand: 'Lasix', sources: ['Iraq', 'Ireland'] }])
  })

  it('H-01 leaves out a brand that means two medicines', () => {
    const sources = {
      Ireland: [found('Zestan', product('lisinopril')), found('Other', product('x'))],
      Italy: [found('Zestan', product('ezetimibe + simvastatin'))],
    }
    const { brands, unclear } = combine(sources, never)
    expect(brands.map(({ brand }) => brand)).toEqual(['Other'])
    expect(unclear).toEqual([
      { brand: 'Zestan', said: ['Ireland: lisinopril', 'Italy: ezetimibe + simvastatin'] },
    ])
  })

  it('H-01 leaves out a brand with an entry that forgot a substance', () => {
    const entries = [product('sofosbuvir + velpatasvir'), product('sofosbuvir')]
    const { brands } = combine({ Ireland: entries.map((each) => found('Epclusa', each)) }, never)
    expect(brands).toEqual([])
  })

  it('keeps the ways of taking it apart', () => {
    const { brands } = combine(
      {
        Ireland: [
          found('Voltarol', product('diclofenac')),
          found('Voltarol', product('diclofenac diethylamine', 'skin')),
        ],
      },
      never,
    )
    expect(brands.map(({ way }) => way)).toEqual(['swallowed', 'skin'])
  })

  it('INV-09 names a controlled brand, also if its line was not understood', () => {
    const lost: BrandFound = { brand: 'Tylex', said: 'codeine (something odd', products: [] }
    const { brands, controlled } = combine(
      { Iraq: [lost], Ireland: [found('Tylex', product('paracetamol'))] },
      isCodeine,
    )
    expect([brands, controlled]).toEqual([[], ['Tylex']])
  })

  const brand: Brand = {
    brand: 'Lasix',
    ...product('furosemide'),
    sources: ['Iraq'],
    lines: 'aaaa',
    checked: '',
  }
  const checked = { ...brand, checked: '2027-02-01 pharmacist AB' }

  it('NFR-SAF-03 keeps a check only while the brand leads to the same lines', () => {
    expect(keepChecks([brand], [checked])).toEqual([checked])
    expect(keepChecks([{ ...brand, lines: 'bbbb' }], [checked])[0]?.checked).toBe('')
  })

  it('writes a file that reads back the same, and refuses a check without a person', () => {
    expect(brandsFromFile(brandsToFile([brand, checked]))).toEqual([brand, checked])
    const text = brandsToFile([{ ...brand, checked: '2027-02-01' }])
    expect(() => brandsFromFile(text)).toThrow('Line 2 is broken')
  })
})

const entry = (name: string, substances: string[], route: string, form = 'Tablet'): string =>
  `<Product><ProductName>${name}</ProductName><DosageForm>${form}</DosageForm>
   <RoutesOfAdministration><RoutesOfAdministration>${route}</RoutesOfAdministration></RoutesOfAdministration>
   <ActiveSubstances>${substances.map((each) => `<ActiveSubstance>${each}</ActiveSubstance>`).join('')}</ActiveSubstances></Product>`

/** Three columns of 100 points. Each row is 20 points high, unless a cell reaches over two. */
const page = (rows: string[][], merged: boolean): Page => ({
  words: rows.flatMap((row, y) =>
    row.flatMap((cell, x) =>
      cell
        .split(' ')
        .map((text, index) => ({ text, x: x * 100 + 10 + index * 20, y: y * 20 + 10 })),
    ),
  ),
  upright: [0, 100, 200, 300].map((at) => ({ at, from: 0, to: rows.length * 20 })),
  level: [...rows.keys(), rows.length].flatMap((row) =>
    merged && row === 2 ? [{ at: 40, from: 0, to: 200 }] : [{ at: row * 20, from: 0, to: 300 }],
  ),
})

describe('reading the sources', () => {
  it('takes all substances, the way and the release from the Irish register', () => {
    const [slow, half] = brandsInIreland(
      entry('Seroquel XR 50 mg', ['Quetiapine fumarate'], 'Oral use', 'Prolonged-release tablet') +
        entry('Odd &amp; Co 5 mg', ['Known', 'Unknown (with more)'], 'Oral use'),
    )
    expect(slow).toMatchObject({
      brand: 'Seroquel XR',
      products: [product('quetiapine', 'swallowed', 'slow')],
    })
    expect(half).toMatchObject({ brand: 'Odd & Co', products: [] })
  })

  it('H-01 never takes a mixed insulin for a fast one', () => {
    const names = ['Humalog', 'Humalog Mix25', 'Humalog NPL', 'NovoMix 30']
    const brands = names.flatMap((name) =>
      brandsInIreland(entry(name, ['Insulin lispro'], 'Subcutaneous use', 'Suspension')),
    )
    expect(brands.map(({ products: [first] }) => first?.special)).toEqual([
      '',
      'mixed',
      'mixed',
      'mixed',
    ])
  })

  it('believes a purchase only if code and name say the same', () => {
    const official = new Map([['01-B00-007', [product('furosemide')]]])
    const buy = (code: string, generic: string) =>
      brandsInIraq([{ code, generic, trade: 'Lasimex 40 mg' }], official)[0]?.products
    expect(buy('01-B00-007', 'Frusemide 40mg Tablet')).toEqual([product('furosemide')])
    expect(buy('01-B00-007', 'Atenolol 40mg Tablet')).toEqual([])
    expect(buy('99-X00-001', 'Frusemide 40mg Tablet')).toEqual([])
  })

  const ROWS = [
    ['National Code', 'Generic Name', 'Trade Name'],
    ['01-B00-007', 'Frusemide 40mg', 'Lasimex'],
    ['01-B00-008', 'Atenolol 50mg', 'Tenormin'],
  ]

  it('reads a purchase from its cells, and reports a code whose line is unclear', () => {
    expect(readTable([page(ROWS, false)])).toEqual({
      purchases: [
        { code: '01-B00-007', generic: 'Frusemide 40mg', trade: 'Lasimex' },
        { code: '01-B00-008', generic: 'Atenolol 50mg', trade: 'Tenormin' },
      ],
      unread: [],
    })
    expect(readTable([page(ROWS, true)])).toEqual({
      purchases: [],
      unread: ['01-B00-007', '01-B00-008'],
    })
    expect(readTable([page(ROWS.slice(1), false)]).unread).toHaveLength(2)
  })
})
