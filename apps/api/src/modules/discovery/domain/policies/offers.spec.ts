import { describe, expect, it } from 'vitest'

import { bestOffers } from './offers.js'

import type { OfferingPharmacy } from './offers.js'

/** `at('one', 'ab', 3)`: pharmacy one has the medicines a and b, and answered in minute 3. */
const at = (pharmacyId: string, has: string, minute: number): OfferingPharmacy => ({
  pharmacyId,
  lines: [...has].map((lineId) => ({
    lineId,
    answeredAt: new Date(minute * 60_000),
    isPositive: true,
  })),
})
const shown = (all: readonly OfferingPharmacy[], most = 5): string[] =>
  bestOffers(all, most).map(({ pharmacyId }) => pharmacyId)

describe('which offers the patient sees', () => {
  it('FR-RSP-022 most medicines first, then the earliest answer', () => {
    expect(shown([at('late', 'ab', 3), at('few', 'a', 1), at('early', 'ab', 2)])).toEqual([
      'early',
      'late',
      'few',
    ])
  })

  it('INV-11 FR-ABU-010 never more than the limit, and the best ones', () => {
    const all = [at('one', 'a', 1), at('two', 'a', 2), at('three', 'abc', 3)]
    expect(shown(all, 2)).toEqual(['three', 'one'])
    expect(shown([], 2)).toEqual([])
  })
})
