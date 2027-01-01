import { describe, expect, it } from 'vitest'

import { BatchNumber } from './batch-number.vo.js'

describe('FR-ADM-040 BatchNumber', () => {
  it.each([
    ['ab-12/3', 'AB-12/3'],
    ['  lot   7 ', 'LOT 7'],
    ['B٠١٢٣٤٥٦٧٨٩', 'B0123456789'],
    ['B۰۱۲۳۴۵۶۷۸۹', 'B0123456789'],
    ['a'.repeat(30), 'A'.repeat(30)],
  ])('writes "%s" as on the pack', (typed, written) => {
    expect(BatchNumber.fromTyped(typed).toString()).toBe(written)
  })

  it.each(['', '  ', '-12', 'دفعة', 'A;B', 'a'.repeat(31)])('refuses "%s"', (typed) => {
    expect(() => BatchNumber.fromTyped(typed)).toThrow('This is not the number of a batch')
  })
})
