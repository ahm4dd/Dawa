import { describe, expect, it } from 'vitest'

import { firstAmount } from './amount.js'
import { controlledIn, rank, rowsOf, searchKey, simplify, nameAlone } from './search.js'

import type { Searchable } from './search.js'

const medicine = (
  name: string,
  ckb: string[],
  ar: string[],
  brands: string[] = [],
): Searchable => ({
  family: name.toLowerCase(),
  title: name,
  name,
  strength: '500 mg',
  officialForm: 'Film-coated tablet',
  spellings: [...ckb, ...ar],
  ingredients: [],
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
    'nortem',
    'phenobarbital',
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
    ['fenobarbital', 'nearly named'],
    ['henobarbital', 'nearly named'],
    ['bortem', 'nearly named'],
    ['ortem', 'nearly named'],
    // Two slips. This word stands in many harmless names.
    ['Forte', undefined],
    ['xan', undefined],
    ['lepit', undefined],
    ['metformin', undefined],
  ])('%s: %s', (text, expected) => {
    expect(controlledIn(names, text)).toBe(expected)
  })
})

it('H-11 a word of a harmless medicine is not a slip of the pen, but the words beside it can be', () => {
  const names = [simplify('کیتامین'), 'xanax']
  const harmless = new Set([simplify('فيتامين')])
  const isNear = (text: string, options = {}) =>
    controlledIn(names, text, { isFinished: true, ...options })
  expect(isNear('فيتامين سي')).toBe('nearly named')
  expect(isNear('فيتامين سي', { harmless })).toBeUndefined()
  expect(isNear('فيتامين زاناکس xanaks', { harmless })).toBe('nearly named')
  expect(isNear('فيتامين xanax', { harmless })).toBe('named')
})

it('INV-09 shows for a nearly controlled name only what begins with it', () => {
  const list = [medicine('Durvalumab', [], []), medicine('Valumax', [], [])]
  const names = (text: string, mustBegin: boolean): string[] =>
    rank(list, text, { mustBegin }).medicines.map(({ name }) => name)
  expect(names('valum', false)).toEqual(['Valumax', 'Durvalumab'])
  expect(names('valum', true)).toEqual(['Valumax'])
  expect(names('valumex', true)).toEqual([])
})

const line = (family: string, name: string, brands: string[] = []) => ({
  ...medicine(name, [], ['باراسيتامول'], brands),
  family,
})

describe('FR-CAT-012 rows', () => {
  const LINES = [
    line('paracetamol', 'Paracetamol', ['Panadol', 'Panadol Baby']),
    line('caffeine + paracetamol', 'Paracetamol + caffeine', ['Panadol Extra']),
    line('paracetamol', 'Paracetamol 1000 mg', ['Panadol']),
  ]
  const rows = (text: string) =>
    rowsOf(rank(LINES, text).medicines).map(({ best, lines }) => [
      best.brand ?? best.name,
      lines.length,
    ])

  it('puts all lines of one medicine together', () => {
    expect(rows('paracetamol')).toEqual([
      ['Paracetamol', 2],
      ['Paracetamol + caffeine', 1],
    ])
  })

  it('gives each brand its own row', () => {
    expect(rows('panadol')).toEqual([
      ['Panadol', 2],
      ['Panadol Baby', 1],
      ['Panadol Extra', 1],
    ])
  })

  it('does not repeat a medicine for its brands when only a form or strength is typed', () => {
    expect(rows('tablet').map(([name]) => name)).not.toContain('Panadol')
  })

  it('says which Arabic or Kurdish name was found', () => {
    expect(rank(LINES, 'باراسيتامول').medicines[0]?.knownAs).toBe('باراسيتامول')
    expect(rank(LINES, 'paracetamol').medicines[0]?.knownAs).toBeUndefined()
  })

  it('H-01 never calls a mixture by the name of one ingredient', () => {
    const mixture = {
      ...medicine('Ibuprofen + paracetamol', [], []),
      ingredients: ['باراسيتامول', 'ايبوبروفين'],
    }
    const [first] = rank([mixture], 'باراسيتامول').medicines
    expect(first?.knownAs).toBeUndefined()
    expect(first?.ingredient).toBe('باراسيتامول')
  })
})

it('H-01 puts the plain medicine before a mixture with the same official name', () => {
  const plain = medicine('Rosuvastatin (as calcium)', [], [])
  const mixture = {
    ...plain,
    family: 'ezetimibe + rosuvastatin',
    title: 'Ezetimibe + rosuvastatin',
    strength: '10mg + Ezetimibe 10mg',
  }
  expect(rank([mixture, plain], 'rosuvastatin').medicines).toEqual([plain, mixture])
  expect(rank([mixture, plain], 'ezetimibe').medicines).toEqual([mixture])
})

it('finds a medicine whose official name is misspelled', () => {
  const misspelled = { ...medicine('Insluin degludec', [], []), family: 'insulin degludec' }
  expect(rank([misspelled], 'insulin degludec').areSimilar).toBe(false)
})

it('puts strengths in the order of their amount', () => {
  const strengths = ['1 g', '500mg', '62.5mcg', 'without', '0.5mg']
  expect(strengths.toSorted((a, b) => firstAmount(a) - firstAmount(b))).toEqual([
    '62.5mcg',
    '0.5mg',
    '500mg',
    '1 g',
    'without',
  ])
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
      'Panadol Baby: Paracetamol',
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

it.each([
  ['Metformin 500 mg', 'metformin'],
  ['metformin 500mg', 'metformin'],
  ['Amoxicillin 500/125', 'amoxicillin'],
  ['ميتفورمين ٥٠٠ ملغ', simplify('ميتفورمين')],
  ['Metformin', 'metformin'],
  ['Metformin 120 mg / 5 ml', 'metformin'],
  ['Metformin 100 µg tablets', 'metformin'],
  ['ميتفورمين ٥٠٠ ملجم أقراص', simplify('ميتفورمين')],
  ['500 mg', ''],
])('FR-ADM-042 a name without its strength and form: %s', (typed, name) => {
  expect(nameAlone(typed)).toBe(name)
})
