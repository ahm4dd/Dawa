import { describe, expect, it } from 'vitest'

import { inGroups, whyNotYet, withoutLeft } from './standing'

import type { RegisteredPharmacy } from '@dawa/contracts'

const all = (['left', 'active', 'waiting', 'refused', 'suspended', 'waiting'] as const).map(
  (participation, index): RegisteredPharmacy => ({
    id: String(index),
    number: index + 1,
    name: { ckb: '', ar: '', en: '' },
    participation,
    licenceEndsOn: null,
    hasHours: true,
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

describe('FR-ADM-003 why a pharmacy cannot take part yet', () => {
  const papers = {
    legalName: '',
    ownerName: '',
    syndicateNumber: '',
    district: '',
    latitude: 0,
    longitude: 0,
  }
  const waiting = {
    participation: 'waiting',
    may: ['reject'],
    papers,
    isLicenceOver: false,
  } as const

  it.each([
    ['its own administrator cannot check it', {}, 'somebodyElse'],
    ['nobody can check a licence that has ended', { isLicenceOver: true }, 'ended'],
    ['it can be accepted', { may: ['verify', 'reject'] }, undefined],
    ['it has no papers', { papers: null }, undefined],
    ['it is suspended', { participation: 'suspended' }, undefined],
    ['and its licence ended', { participation: 'suspended', isLicenceOver: true }, 'renewFirst'],
    ['it takes part', { participation: 'active', isLicenceOver: true }, undefined],
  ] as const)('%s', (_, given, why) => {
    expect(whyNotYet({ ...waiting, ...given })).toBe(why)
  })
})
