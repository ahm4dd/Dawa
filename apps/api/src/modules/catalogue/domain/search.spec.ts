import { describe, expect, it } from 'vitest'

import { rank, searchKey, simplify } from './search.js'

import type { Searchable } from './search.js'

const medicine = (name: string, ckb: string[], ar: string[]): Searchable => ({
  name,
  strength: '500 mg',
  officialForm: 'Film-coated tablet',
  spellings: [...ckb, ...ar],
})

const MEDICINES = [
  medicine('Metformin', ['مێتفۆرمین'], ['ميتفورمين']),
  medicine('Omeprazole', ['ئۆمیپرازۆڵ'], ['أوميبرازول']),
  medicine('Budesonide + formoterol', ['بودێسۆناید فۆرمۆتێرۆڵ'], ['بوديزونيد فورموتيرول']),
]

const found = (text: string): string[] => rank(MEDICINES, text).map(({ name }) => name)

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

  it('FR-CAT-011 puts exact beginnings before mistakes', () => {
    const similar = [medicine('Formaterin', [], []), medicine('Formoterol', [], [])]
    expect(rank(similar, 'formote').map(({ name }) => name)).toEqual(['Formoterol', 'Formaterin'])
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
    expect(rank(similar, 'parac').map(({ name }) => name)).toEqual([
      'Paracetamol',
      'Paracetamol + Codeine',
    ])
  })

  it('FR-CAT-011 puts a name that begins with everything typed first', () => {
    const similar = [
      medicine('Glucose or anhydrous', [], []),
      medicine('Glucose anhydrous + Sodium chloride + Potassium chloride', [], []),
    ]
    expect(rank(similar, 'glucose anhydrous')[0]?.name).toContain('Sodium')
  })

  it('writes one key for the index', () => {
    expect(searchKey(medicine('Metformin', [], []))).toBe('metformin 500mg film coated tablet')
  })
})

it('NFR-LOC-04 joins letters that people use for each other', () => {
  expect(simplify('ڕۆڵێکە')).toBe(simplify('رولیكه'))
})
