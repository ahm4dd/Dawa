import { describe, expect, it } from 'vitest'

import { possibleDecisions, versionOf } from '@/modules/pharmacy/domain/policies/licence.js'

import { Pharmacy } from './pharmacy.js'

import type { StoredPharmacy } from './pharmacy.js'

const licence = { number: 'A-1', authority: 'Example', expiresOn: '2027-12-31' }
const papers = {
  legalName: 'Example',
  ownerName: 'Example pharmacist',
  syndicateNumber: 'S-1',
  district: 'Example',
  latitude: 35.56,
  longitude: 45.43,
}
const load = (stored: Partial<StoredPharmacy> = {}): Pharmacy =>
  new Pharmacy({
    id: 'pharmacy',
    number: 1,
    state: 'VERIFIED',
    reason: null,
    daysLeft: 100,
    licence,
    papers,
    decidedBy: 'first',
    ...stored,
  })

describe('pharmacy', () => {
  it('FR-ADM-003 is not verified by whoever typed its licence', () => {
    const pharmacy = load({ state: 'PENDING' })
    expect(() => pharmacy.decide({ to: 'verify' }, 'first')).toThrow('Another administrator')
    expect(pharmacy.changes).toBeUndefined()
    expect(pharmacy.decide({ to: 'verify' }, 'second')).toEqual({ hasLeft: false, isBack: false })
    expect(pharmacy.changes?.to).toMatchObject({ state: 'VERIFIED', decidedBy: 'second' })
  })

  it('INV-21 leaves with every decision after which it is suspended, also a second one', () => {
    const suspended = { state: 'SUSPENDED', reason: 'SAFETY' } as const
    const suspend = { to: 'suspend', reason: 'OTHER' } as const
    const left = { hasLeft: true, isBack: false }
    expect(load().decide(suspend, 'second')).toEqual(left)
    expect(load(suspended).decide(suspend, 'second')).toEqual(left)
    expect(load(suspended).decide({ to: 'renew', licence, daysLeft: 9 }, 'second')).toEqual(left)
    expect(load().decide({ to: 'deactivate' }, 'second')).toEqual(left)
  })

  it('changes nothing if it is so already', () => {
    const pharmacy = load()
    expect(pharmacy.decide({ to: 'verify' }, 'second')).toBeUndefined()
    expect(pharmacy.changes).toBeUndefined()
  })

  it('FR-PHA-009 comes back with a new licence, and knows how long that one lasts', () => {
    const pharmacy = load({ state: 'SUSPENDED', reason: 'LICENCE_EXPIRED', daysLeft: -3 })
    const next = { ...licence, expiresOn: '2028-12-31' }
    expect(pharmacy.decide({ to: 'renew', licence: next, daysLeft: 365 }, 'second')).toEqual({
      hasLeft: false,
      isBack: true,
    })
    expect(pharmacy.standing).toEqual({ state: 'VERIFIED', reason: null, daysLeft: 365 })
    expect(pharmacy.licence).toEqual(next)
  })

  it('a renewal with the same words is still a decision that somebody has made', () => {
    const pharmacy = load()
    expect(pharmacy.decide({ to: 'renew', licence, daysLeft: 100 }, 'second')).toBeDefined()
    expect(pharmacy.changes?.to.decidedBy).toBe('second')
  })

  it('FR-PHA-009 the clock suspends it only after the last day', () => {
    expect(load({ daysLeft: 0 }).endLicence()).toBe(false)
    expect(load({ daysLeft: -1, state: 'PENDING' }).endLicence()).toBe(false)
    const pharmacy = load({ daysLeft: -1 })
    expect(pharmacy.endLicence()).toBe(true)
    expect(pharmacy.changes?.to).toMatchObject({
      state: 'SUSPENDED',
      reason: 'LICENCE_EXPIRED',
      decidedBy: null,
    })
    expect(pharmacy.endLicence()).toBe(false)
  })

  it('DR-01 is not verified as long as nobody has written down who answers for it', () => {
    const pharmacy = load({ state: 'PENDING', papers: null })
    expect(() => pharmacy.decide({ to: 'verify' }, 'second')).toThrow('without a legal name')
    expect(pharmacy.changes).toBeUndefined()
    expect(pharmacy.decide({ to: 'reject', reason: 'OTHER' }, 'second')).toBeDefined()
  })

  it('FR-PHA-008 takes other papers in the state that it has, and only from inside Iraq', () => {
    const moved = { ...papers, latitude: 35.6 }
    for (const reason of [null, 'SAFETY'] as const) {
      const state = reason ? 'SUSPENDED' : 'VERIFIED'
      const pharmacy = load({ state, reason })
      expect(pharmacy.decide({ to: 'correct', papers: moved }, 'second')?.isBack).toBe(false)
      expect(pharmacy.papers).toEqual(moved)
      expect(pharmacy.changes?.to).toMatchObject({ state, reason, licence, decidedBy: 'second' })
    }
    const swapped = { ...papers, latitude: 45.43, longitude: 35.56 }
    expect(() => load().decide({ to: 'correct', papers: swapped }, 'second')).toThrow('not in Iraq')
    const waits = load({ state: 'PENDING' })
    expect(() => waits.decide({ to: 'correct', papers: moved }, 'second')).toThrow('PENDING')
  })

  it('counts changes from what was stored last', () => {
    const pharmacy = load()
    pharmacy.decide({ to: 'suspend', reason: 'SAFETY' }, 'second')
    pharmacy.markStored()
    expect(pharmacy.changes).toBeUndefined()
    pharmacy.decide({ to: 'reinstate' }, 'second')
    expect(pharmacy.changes).toMatchObject({
      from: { state: 'SUSPENDED' },
      to: { state: 'VERIFIED' },
    })
  })

  // Every state, with and without papers and a valid licence, by whoever decided last or not.
  const situations = (['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED', 'DEACTIVATED'] as const)
    .flatMap((state) => [null, papers].map((read) => ({ state, papers: read })))
    .flatMap((each) => [null, -1, 0].map((daysLeft) => ({ ...each, daysLeft })))
    .flatMap((each) => ['first', 'second'].map((who) => ({ ...each, who })))

  it.each(situations)(
    'FR-ADM-002 offers exactly what it then accepts: $state $daysLeft $who',
    ({ who, ...situation }) => {
      const reason = situation.state === 'SUSPENDED' ? ('SAFETY' as const) : null
      const decisions = [
        { to: 'verify' },
        { to: 'reject', reason: 'OTHER' },
        { to: 'renew', licence, daysLeft: 9 },
        { to: 'correct', papers },
        { to: 'suspend', reason: 'OTHER' },
        { to: 'reinstate' },
        { to: 'deactivate' },
      ] as const
      const accepted = decisions.filter((decision) => {
        try {
          return load({ ...situation, reason }).decide(decision, who) !== undefined
        } catch {
          return false
        }
      })
      const offered = possibleDecisions({ ...situation, reason, decidedBy: 'first' }, who)
      expect(offered).toEqual(accepted.map(({ to }) => to))
    },
  )
})

describe('the version that an administrator has read', () => {
  const read = { state: 'SUSPENDED', reason: 'SAFETY', licence, papers } as const

  it.each([
    { state: 'VERIFIED' },
    { reason: 'OTHER' },
    { licence: null },
    { licence: { ...licence, number: 'other' } },
    { licence: { ...licence, authority: 'other' } },
    { licence: { ...licence, expiresOn: '2098-01-01' } },
    { papers: null },
    { papers: { ...papers, legalName: 'other' } },
    { papers: { ...papers, ownerName: 'other' } },
    { papers: { ...papers, syndicateNumber: 'other' } },
    { papers: { ...papers, district: 'other' } },
    { papers: { ...papers, latitude: 1 } },
    { papers: { ...papers, longitude: 1 } },
  ] as const)('is another one after %o', (change) => {
    expect(versionOf({ ...read, ...change })).not.toBe(versionOf(read))
  })

  it('is the same for the same', () => {
    expect(versionOf({ ...read, papers: { ...papers } })).toBe(versionOf(read))
  })
})
