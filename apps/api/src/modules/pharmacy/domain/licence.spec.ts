import { describe, expect, it } from 'vitest'

import { changeBy, endsSoon, participationOf } from './licence.js'

import type { Decision, PharmacyState, Standing } from './licence.js'

const at = (
  state: PharmacyState,
  reason: Standing['reason'] = null,
  daysLeft: number | null = 100,
): Standing => ({ state, reason, daysLeft })

const licence = { number: 'A-1', authority: 'Example', expiresOn: '2099-12-31' }
const renew = (daysLeft: number): Decision => ({ to: 'renew', licence, daysLeft })

describe('FR-PHA-010 what a decision changes', () => {
  it.each<[Decision, Standing, PharmacyState]>([
    [{ to: 'verify' }, at('PENDING'), 'VERIFIED'],
    [{ to: 'reject', reason: 'LICENCE_PROBLEM' }, at('PENDING'), 'REJECTED'],
    [{ to: 'suspend', reason: 'SAFETY' }, at('VERIFIED'), 'SUSPENDED'],
    [{ to: 'suspend', reason: 'SAFETY' }, at('SUSPENDED', 'LICENCE_EXPIRED'), 'SUSPENDED'],
    [{ to: 'reinstate' }, at('SUSPENDED', 'SAFETY'), 'VERIFIED'],
    [{ to: 'deactivate' }, at('VERIFIED'), 'DEACTIVATED'],
    [{ to: 'deactivate' }, at('SUSPENDED', 'SAFETY'), 'DEACTIVATED'],
  ])('%j from %j', (decision, now, state) => {
    const reason = 'reason' in decision ? decision.reason : null
    expect(changeBy(now, decision)).toEqual({ state, reason })
  })

  it('changes nothing if it is so already', () => {
    expect(changeBy(at('VERIFIED'), { to: 'verify' })).toBeUndefined()
    expect(changeBy(at('SUSPENDED', 'SAFETY'), { to: 'suspend', reason: 'SAFETY' })).toBeUndefined()
  })

  it.each<[Decision, Standing]>([
    [{ to: 'verify' }, at('REJECTED', 'OTHER')],
    [{ to: 'verify' }, at('SUSPENDED', 'SAFETY')],
    [{ to: 'reinstate' }, at('PENDING')],
    [{ to: 'reinstate' }, at('DEACTIVATED')],
    [{ to: 'suspend', reason: 'OTHER' }, at('PENDING')],
    [renew(10), at('DEACTIVATED')],
    [renew(10), at('REJECTED', 'OTHER')],
  ])('refuses %j from %j', (decision, now) => {
    expect(() => changeBy(now, decision)).toThrow('cannot do this')
  })

  it('FR-PHA-009 accepts a licence on its last day and not after it', () => {
    expect(changeBy(at('PENDING', null, 0), { to: 'verify' })).toBeDefined()
    expect(changeBy(at('VERIFIED'), renew(0))).toBeDefined()
    for (const daysLeft of [-1, null]) {
      expect(() => changeBy(at('PENDING', null, daysLeft), { to: 'verify' })).toThrow('ended')
      expect(() => changeBy(at('SUSPENDED', 'SAFETY', daysLeft), { to: 'reinstate' })).toThrow(
        'ended',
      )
    }
    expect(() => changeBy(at('VERIFIED'), renew(-1))).toThrow('ended')
  })

  it('a new licence ends only the suspension that the old licence has caused', () => {
    expect(changeBy(at('SUSPENDED', 'LICENCE_EXPIRED', -3), renew(365))).toEqual({
      state: 'VERIFIED',
      reason: null,
      licence,
    })
    expect(changeBy(at('SUSPENDED', 'SAFETY'), renew(365))).toEqual({
      state: 'SUSPENDED',
      reason: 'SAFETY',
      licence,
    })
    expect(changeBy(at('PENDING'), renew(365))).toMatchObject({ state: 'PENDING' })
  })
})

describe('what a pharmacy is told about itself', () => {
  it.each<[Standing, string]>([
    [at('PENDING'), 'waiting'],
    [at('VERIFIED'), 'active'],
    [at('VERIFIED', null, 0), 'active'],
    [at('VERIFIED', null, -1), 'licence-ended'],
    [at('SUSPENDED', 'LICENCE_EXPIRED', -1), 'licence-ended'],
    [at('SUSPENDED', 'SAFETY'), 'suspended'],
    [at('REJECTED', 'OTHER'), 'refused'],
    [at('DEACTIVATED'), 'left'],
  ])('%j is %s', (standing, expected) => {
    expect(participationOf(standing)).toBe(expected)
  })

  it.each([
    [31, false],
    [30, true],
    [0, true],
    [-1, false],
  ])('FR-PHA-009 with %i days left the warning is %s', (daysLeft, expected) => {
    expect(endsSoon(at('VERIFIED', null, daysLeft))).toBe(expected)
  })
})
