import { describe, expect, it } from 'vitest'

import { inGroups, withoutLeft } from './standing'

import type { RegisteredPharmacy } from '@dawa/contracts'

const all = (['left', 'active', 'waiting', 'refused', 'suspended', 'waiting'] as const).map(
  (participation, index): RegisteredPharmacy => ({
    id: String(index),
    number: index + 1,
    name: { ckb: '', ar: '', en: '' },
    participation,
    licenceEndsOn: null,
  }),
)
const numbers = (pharmacies: readonly RegisteredPharmacy[]): number[] =>
  pharmacies.map(({ number }) => number)

describe('FR-ADM-001 the list of pharmacies', () => {
  it('has the queue first, in its order, and at the end those that are over', () => {
    const { waiting, checked } = inGroups(all)
    expect(numbers(waiting)).toEqual([3, 6])
    expect(numbers(checked)).toEqual([2, 5, 1, 4])
  })

  it('offers nobody a job at one that is over', () => {
    expect(numbers(withoutLeft(all))).toEqual([2, 3, 5, 6])
  })
})
