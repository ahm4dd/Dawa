import { describe, expect, it } from 'vitest'

import { rangeNow } from './range.js'

const NOW = new Map([
  ['P-03', 60],
  ['P-04', 30],
  ['P-22', 10],
  ['P-44', 20],
  ['P-67', 2],
])

describe('FR-ADM-020 what an administrator can choose now', () => {
  it.each([
    // Between the one below it and the one above it.
    ['P-22', { least: 3, most: 30 }, { least: 3, most: 30 }],
    ['P-22', { least: 1, most: 90 }, { least: 3, most: 59 }],
    ['P-03', { least: 5, most: 240 }, { least: 11, most: 240 }],
    ['P-44', { least: 5, most: 60 }, { least: 5, most: 29 }],
    ['P-04', { least: 20, most: 240 }, { least: 21, most: 240 }],
    ['P-67', { least: 1, most: 15 }, { least: 1, most: 9 }],
    // Nothing else depends on it.
    ['P-11', { least: 1, most: 20 }, { least: 1, most: 20 }],
  ])('%s', (id, range, now) => {
    expect(rangeNow(id, range, NOW)).toEqual(now)
  })

  it('is the whole range while the other one does not exist', () => {
    expect(rangeNow('P-22', { least: 3, most: 30 }, new Map())).toEqual({ least: 3, most: 30 })
  })
})
