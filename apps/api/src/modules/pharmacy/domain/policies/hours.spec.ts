import { describe, expect, it } from 'vitest'

import { assertNearDay, assertPeriods } from './hours.js'

import type { Period } from './hours.js'

const periods = (...texts: string[]): Period[] =>
  texts.map((text) => {
    const [opensAt = '', closesAt = ''] = text.split('-')
    return { opensAt, closesAt }
  })

describe('FR-PHA-015 the hours of one day', () => {
  it.each([
    [[]],
    [['08:00-22:00']],
    [['16:00-22:00', '08:00-13:00']],
    [['08:00-13:00', '13:00-16:00', '16:00-02:00']],
    [['00:00-00:00']],
    // Until nine the next morning. The next day has its own hours.
    [['08:00-10:00', '22:00-09:00']],
  ])('%s is possible', (texts) => {
    expect(() => assertPeriods(periods(...texts), 3)).not.toThrow()
  })

  it.each([
    [['08:00-13:00', '12:59-16:00']],
    [['08:00-08:00', '10:00-11:00']],
    [['22:00-06:00', '23:00-23:30']],
  ])('%s overlaps', (texts) => {
    expect(() => assertPeriods(periods(...texts), 3)).toThrow('overlap')
  })

  it('P-35 has at most three periods', () => {
    const four = periods('01:00-02:00', '03:00-04:00', '05:00-06:00', '07:00-08:00')
    expect(() => assertPeriods(four, 3)).toThrow('At most 3')
  })
})

it('FR-PHA-016 an exception is for a day from yesterday to a year ahead', () => {
  for (const near of [-1, 0, 366]) expect(() => assertNearDay(near)).not.toThrow()
  for (const far of [-2, 367]) expect(() => assertNearDay(far)).toThrow('Only days')
})
