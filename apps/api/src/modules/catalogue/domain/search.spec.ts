import { describe, expect, it } from 'vitest'

import { controlledIn, rank, searchKey, simplify } from './search.js'

import type { Searchable } from './search.js'

const medicine = (
  name: string,
  ckb: string[],
  ar: string[],
  brands: string[] = [],
): Searchable => ({
  name,
  strength: '500 mg',
  officialForm: 'Film-coated tablet',
  spellings: [...ckb, ...ar],
  brands,
})

const MEDICINES = [
  medicine('Metformin', ['مێتفۆرمین'], ['ميتفورمين']),
  medicine('Omeprazole', ['ئۆمیپرازۆڵ'], ['أوميبرازول']),
  medicine('Budesonide + formoterol', ['بودێسۆناید فۆرمۆتێرۆڵ'], ['بوديزونيد فورموتيرول']),
]

const found = (text: string): string[] => rank(MEDICINES, text).medicines.map(({ name }) => name)

describe('FR-CAT-010 search', () => {
  it('shows everything in the usual order while nothing is typed', () => {
    expect(found('  ')).toEqual(['Metformin', 'Omeprazole', 'Budesonide + formoterol'])
  })

  it.each([
    ['the first letters', 'met'],
    ['capital letters', 'METF'],
    ['Kurdish', 'مێتفۆرمین'],
    ['Kurdish without its special letters', 'میتفورمین'],
    ['Arabic', 'ميتفورمين'],
    ['Arabic with vowel signs', 'مِيتفورمين'],
    ['a wrong letter', 'metfarmin'],
    ['a missing letter', 'metfrmin'],
    ['an extra letter', 'mettformin'],
  ])('finds Metformin by %s', (_kind, text) => {
    expect(found(text)).toEqual(['Metformin'])
  })

  it('treats the kinds of alef as one', () => {
    expect(found('اوميبرازول')).toEqual(['Omeprazole'])
  })

  it('finds a second word, and wants every word to fit', () => {
    expect(found('formoterol')).toEqual(['Budesonide + formoterol'])
    expect(found('formoterol bud')).toEqual(['Budesonide + formoterol'])
    expect(found('formoterol met')).toEqual([])
  })

  it('H-01 never mixes similar names with exact ones, and says when they are only similar', () => {
    const similar = [medicine('Formaterin', [], []), medicine('Formoterol', [], [])]
    const search = (text: string) => {
      const { medicines, areSimilar } = rank(similar, text)
      return [areSimilar, ...medicines.map(({ name }) => name)]
    }
    expect(search('formote')).toEqual([false, 'Formoterol'])
    expect(search('formotarol')).toEqual([true, 'Formoterol'])
    expect(search('something')).toEqual([false])
  })

  it('does not guess for short words or two mistakes', () => {
    expect(found('mat')).toEqual([])
    expect(found('matfarmin')).toEqual([])
  })

  it.each(['omep 500', 'omep 500mg', 'omep 500 mg', 'omeprazole film'])(
    'finds by strength and form: %s',
    (text) => expect(found(text)).toEqual(['Omeprazole']),
  )

  it('puts one ingredient before a mixture', () => {
    const similar = [medicine('Paracetamol + Codeine', [], []), medicine('Paracetamol', [], [])]
    expect(rank(similar, 'parac').medicines.map(({ name }) => name)).toEqual([
      'Paracetamol',
      'Paracetamol + Codeine',
    ])
  })

  it('FR-CAT-011 puts a name that begins with everything typed first', () => {
    const similar = [
      medicine('Glucose or anhydrous', [], []),
      medicine('Glucose anhydrous + Sodium chloride + Potassium chloride', [], []),
    ]
    expect(rank(similar, 'glucose anhydrous').medicines[0]?.name).toContain('Sodium')
  })

  it('writes one key for the index', () => {
    expect(searchKey(medicine('Metformin', [], []))).toBe('metformin 500mg film coated tablet')
  })
})

describe('INV-09 names of controlled medicines', () => {
  const names = [
    'tramadol',
    'co codamol',
    'xanax',
    'diazepam',
    'codeine',
    'epitiostanol',
    'مورفین',
  ].map((name) => simplify(name))

  it.each([
    ['TRAMADOL', 'named'],
    ['tab tramadol 50mg', 'named'],
    ['10mg diazepam', 'named'],
    ['Tramadol/Paracetamol', 'named'],
    ['paracetamol codeine', 'named'],
    ['cocodamol', 'named'],
    ['مورفين', 'named'],
    ['zanax', 'nearly named'],
    ['tramadl', 'nearly named'],
    ['tramad', 'nearly named'],
    ['apomorphine', undefined],
    ['آبومورفين', undefined],
    ['trama', 'nearly named'],
    ['xan', undefined],
    ['lepit', undefined],
    ['metformin', undefined],
  ])('%s: %s', (text, expected) => {
    expect(controlledIn(names, text)).toBe(expected)
  })
})

it('INV-09 shows for a nearly controlled name only what begins with it', () => {
  const list = [medicine('Durvalumab', [], []), medicine('Valumax', [], [])]
  const names = (text: string, mustBegin: boolean): string[] =>
    rank(list, text, { mustBegin }).medicines.map(({ name }) => name)
  expect(names('valum', false)).toEqual(['Valumax', 'Durvalumab'])
  expect(names('valum', true)).toEqual(['Valumax'])
  expect(names('valumex', true)).toEqual([])
})

describe('FR-CAT-010 brands', () => {
  const list = [
    medicine('Paracetamol', [], [], ['Panadol', 'Panadol Baby', 'Calpol']),
    medicine('Paracetamol + Caffeine', [], [], ['Panadol Extra']),
    medicine('Losartan', [], [], ['Cozaar']),
    medicine('Losartan + Hydrochlorothiazide', [], [], ['Cozaar Comp']),
    medicine('Ibuprofen', [], [], ['Nurofen', 'Cold Relief']),
  ]
  const search = (text: string): string[] =>
    rank(list, text).medicines.map(({ name, brand }) => `${brand ?? '-'}: ${name}`)

  it('puts the brand that was typed before its relatives, and says which one it was', () => {
    expect(search('panadol')).toEqual([
      'Panadol: Paracetamol',
      'Panadol Extra: Paracetamol + Caffeine',
    ])
    expect(search('cozaar')[0]).toBe('Cozaar: Losartan')
    expect(search('losartan')[0]).toBe('-: Losartan')
  })

  it('H-01 wants all words in one name', () => {
    expect(search('panadol extra')).toEqual(['Panadol Extra: Paracetamol + Caffeine'])
    expect(search('cozaar comp')).toEqual(['Cozaar Comp: Losartan + Hydrochlorothiazide'])
    expect(search('nurofen cold')).toEqual([])
    expect(search('panadol paracetamol')).toEqual([])
  })

  it('forgives f for ph, and puts one ingredient first also by an Arabic name', () => {
    const more = [
      medicine('Dapagliflozin + Metformin', [], ['ميتفورمين'], []),
      medicine('Metformin hydrochloride', [], ['ميتفورمين'], ['Glucophage']),
    ]
    expect(rank(more, 'glucofage')).toMatchObject({
      areSimilar: true,
      medicines: [{ brand: 'Glucophage' }],
    })
    expect(rank(more, 'ميتفورمين').medicines[0]?.name).toBe('Metformin hydrochloride')
  })

  it('takes strength and form from the medicine', () => {
    expect(search('panadol 500 mg tablet')[0]).toBe('Panadol: Paracetamol')
    expect(search('panadol 250')).toEqual([])
  })
})

it('NFR-LOC-04 joins letters that people use for each other', () => {
  expect(simplify('ڕۆڵێکە')).toBe(simplify('رولیكه'))
})
