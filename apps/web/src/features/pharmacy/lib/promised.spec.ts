import { expect, it } from 'vitest'

import { promisedPacks } from './promised'

import type { PharmacyReservation } from '@dawa/contracts'

const medicine = (id: string) => ({
  id,
  name: id,
  strength: '500 mg',
  form: 'tablet' as const,
  officialForm: 'Tablet',
  route: 'Oral',
})
const reservation = (
  state: PharmacyReservation['state'],
  ...packs: [string, number][]
): PharmacyReservation => ({
  id: 'r',
  state,
  reservedAt: '2027-01-10T12:00:00.000Z',
  endsAt: null,
  medicines: packs.map(([id, count]) => ({
    medicine: medicine(id),
    packs: count,
    isKeptBack: false,
  })),
})

it('FR-RES-024 counts only what is set aside, and only this medicine', () => {
  const all = [
    reservation('confirmed', ['a', 2], ['b', 5]),
    reservation('confirmed', ['a', 1]),
    // Not promised yet: this is the question that somebody is just answering.
    reservation('pending', ['a', 9]),
  ]
  expect(promisedPacks(all, 'a')).toBe(3)
  expect(promisedPacks(all, 'b')).toBe(5)
  expect(promisedPacks(all, 'c')).toBe(0)
})
