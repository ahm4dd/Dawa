import { expect, it } from 'vitest'

import { searched, wasAt, withOlder } from './earlier'

import type { Activity } from './request-state'

interface Parts {
  readonly name?: string
  readonly typed?: string | null
  readonly offers?: readonly [number, string][]
  readonly collectedAt?: number
  readonly endedAt?: number
}

const medicine = (name: string, strength = '500 mg') => ({
  id: name,
  name,
  strength,
  form: 'tablet' as const,
  officialForm: '',
  route: '',
})
const at = (number: number) => ({
  pharmacy: { id: `p${number}`, number, name: { ckb: `Pharmacy ${number}`, ar: '', en: '' } },
})

const earlier = (id: string, parts: Parts = {}): Activity =>
  ({
    request: {
      id,
      reference: `R-${id.toUpperCase().padStart(5, 'K')}`,
      lines: [
        {
          id: 'line',
          medicine: parts.name === undefined ? null : medicine(parts.name),
          typed: parts.typed ? { name: parts.typed, strength: null, form: null } : null,
          packs: 7,
        },
      ],
      offers: (parts.offers ?? []).map(([number, name]) => ({
        ...at(number),
        lines: [
          { id: 'line', answer: 'alternative', offered: { medicine: medicine(name), packs: 1 } },
        ],
      })),
      earlierOffers: [],
    },
    reservations:
      parts.collectedAt === undefined
        ? []
        : [{ ...at(parts.collectedAt), state: 'collected', medicines: [] }],
    ended: parts.endedAt === undefined ? [] : [{ ...at(parts.endedAt), state: 'expired' }],
  }) as unknown as Activity

const ALL = [
  earlier('a', { name: 'Paracetamol', collectedAt: 1 }),
  earlier('b', { name: 'Amoxicillin', endedAt: 12 }),
  earlier('c', { typed: 'ئۆمێپرازۆل كبسولة', offers: [[2, 'Omeprazole']] }),
  earlier('d', { typed: null }),
]
/** The requests with a reservation at this pharmacy. */
const reservedAt = (number: number): string[] =>
  ALL.filter((each) => wasAt(each, `p${number}`)).map(({ request }) => request.id)

const find = (text: string, kind: 'all' | 'collected' | 'not' = 'all'): string =>
  searched(ALL, { text, kind })
    .map(({ request }) => request.id)
    .join('')

it.each([
  ['', 'abcd'],
  ['  ', 'abcd'],
  ['parac', 'a'],
  ['CILLIN', 'b'],
  ['amoxicillin 500', 'b'],
  ['500mg', 'abc'],
  // The medicine that a pharmacist offered for a typed name.
  ['omepra', 'c'],
  ['r-kkkkd', 'd'],
  ['ibuprofen', ''],
])('FR-ACC-020 finds by medicine and reference: "%s"', (text, ids) => {
  expect(find(text)).toBe(ids)
})

it.each([
  ['pharmacy 1', 'a'],
  ['pharmacy 12', 'b'],
  ['Pharmacy ٢', 'c'],
  // Of one medicine and another pharmacy, and how many packs, is not what was asked.
  ['pharmacy 7', ''],
  ['paracetamol 12', ''],
])('FR-ACC-020 finds by pharmacy: "%s"', (text, ids) => {
  expect(find(text)).toBe(ids)
})

it.each(['ئۆمێپرازۆل', 'ئومیپرازول', 'ميبرازول', 'کبسوله', 'كَبسولة'])(
  'takes letters as the same that a reader takes as the same: "%s"',
  (text) => {
    expect(find(text)).toBe('c')
  },
)

it('FR-REQ-017 does not find a deleted name by the words that stand in its place', () => {
  expect(find('deleted') + find('typed')).toBe('')
})

it('shows only what was collected, or only what was not', () => {
  expect([find('', 'collected'), find('', 'not'), find('parac', 'not')]).toEqual(['a', 'bcd', ''])
})

it('has each request once, as the newest list knows it', () => {
  const now = earlier('b', { name: 'Newer' })
  const all = withOlder([now], ALL)
  expect(all.map(({ request }) => request.id).join('')).toBe('bacd')
  expect(all[0]).toBe(now)
})

it('knows where something was reserved, collected or not, but not where it was only offered', () => {
  expect([1, 12, 2].map((number) => reservedAt(number))).toEqual([['a'], ['b'], []])
})
