import { describe, expect, it } from 'vitest'

import { Pharmacy } from './pharmacy.js'

import type { StoredPharmacy } from './pharmacy.js'

const licence = { number: 'A-1', authority: 'Example', expiresOn: '2027-12-31' }
const load = (stored: Partial<StoredPharmacy> = {}): Pharmacy =>
  new Pharmacy({
    id: 'pharmacy',
    number: 1,
    state: 'VERIFIED',
    reason: null,
    daysLeft: 100,
    licence,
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
})
