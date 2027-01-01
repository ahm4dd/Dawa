import { describe, expect, it } from 'vitest'

import { grouped, LIMIT_GROUPS, typedNumber } from './limits'

import type { Parameter } from '@dawa/contracts'

const limit = (id: string): Parameter => ({
  id,
  value: 1,
  standard: 1,
  least: 1,
  most: 2,
  unit: 'count',
  isLive: true,
})

describe('the limits on the page', () => {
  it('stand in their groups, and none is lost', () => {
    const shown = grouped([limit('P-99'), limit('P-04'), limit('P-22')])
    expect(shown.map(({ group, limits }) => [group, limits.map(({ id }) => id)])).toEqual([
      ['reservations', ['P-22', 'P-04']],
      ['other', ['P-99']],
    ])
  })

  it('stand there only once', () => {
    const ids = Object.values(LIMIT_GROUPS).flat()
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('a typed number', () => {
  it.each([
    ['90', 90],
    [' 90 ', 90],
    ['٩٠', 90],
    ['۹۰', 90],
    ['0', 0],
  ])('%s', (text, number) => {
    expect(typedNumber(text)).toBe(number)
  })

  it.each(['', '-5', '9.5', '1e3', 'ten', '1234567'])('is not %s', (text) => {
    expect(typedNumber(text)).toBeNull()
  })
})
