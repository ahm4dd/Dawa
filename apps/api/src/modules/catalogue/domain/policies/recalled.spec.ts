import { describe, expect, it } from 'vitest'

import { isRecalled } from './recalled.js'

const ALL = { brand: null, batch: null }

describe('FR-ADM-042 isRecalled', () => {
  it.each([
    [[ALL], true],
    [[{ brand: null, batch: 'B12' }, ALL], true],
    [[{ brand: 'Zorvaqil', batch: null }], false],
    [[{ brand: null, batch: 'B12' }], false],
    [[], false],
  ])('%j: %s', (recalls, is) => {
    expect(isRecalled({ recalls })).toBe(is)
  })

  it('is false for a medicine without any', () => {
    expect(isRecalled({})).toBe(false)
  })
})
