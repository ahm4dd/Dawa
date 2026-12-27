import { describe, expect, it } from 'vitest'

import { bestOffers } from './offers.js'

import type { OfferingPharmacy } from './offers.js'

/** `at('one', 'ab', 3)`: pharmacy one has the medicines a and b, and answered in minute 3. */
const at = (
  pharmacyId: string,
  has: string,
  minute: number,
  door: 'open' | 'closed' = 'open',
): OfferingPharmacy => ({
  pharmacyId,
  isOpen: door === 'open',
  lines: [...has].map((lineId) => ({ lineId, answeredAt: new Date(minute * 60_000) })),
})
const shown = (all: readonly OfferingPharmacy[], lines = 'abcd', most = 5): string[] =>
  bestOffers(all, [...lines], most).map(({ pharmacyId }) => pharmacyId)

describe('which offers the patient sees', () => {
  it('FR-RSP-022 most medicines first, then the earliest answer', () => {
    expect(shown([at('late', 'ab', 3), at('few', 'a', 1), at('early', 'ab', 2)])).toEqual([
      'early',
      'late',
      'few',
    ])
  })

  it('CR-37 an open pharmacy comes before a closed one, and takes its place', () => {
    const all = [at('shut', 'ab', 1, 'closed'), at('one', 'a', 2), at('two', 'a', 3)]
    expect(shown(all)).toEqual(['one', 'two', 'shut'])
    expect(shown(all, 'ab', 2)).toEqual(['one', 'shut'])
    expect(shown(all, 'a', 2)).toEqual(['one', 'two'])
  })

  it('CR-37 five pharmacies with three medicines do not hide the only one with the fourth', () => {
    const many = [1, 2, 3, 4, 5].map((minute) => at(`many${minute}`, 'abc', minute))
    expect(shown([...many, at('only', 'd', 9)])).toEqual([
      'many1',
      'many2',
      'many3',
      'many4',
      'only',
    ])
  })

  it('INV-11 FR-ABU-010 never more than the limit, in the order of the request', () => {
    const each = [...'abcd'].map((line, index) => at(`has ${line}`, line, 9 - index))
    expect(shown(each, 'abcd', 1)).toEqual(['has a'])
    expect(shown(each, 'dcba', 2)).toEqual(['has d', 'has c'])
    expect(shown([], 'abcd')).toEqual([])
  })
})
