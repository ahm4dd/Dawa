import { describe, expect, it } from 'vitest'

import { READABLE } from '@/shared-kernel/readable-code.js'

import { RequestReference } from './request-reference.vo.js'

describe('FR-REQ-011 RequestReference value object', () => {
  it('generates an opaque R-XXXXX code from the unambiguous alphabet', () => {
    let step = 0
    const ref = RequestReference.create((limit) => {
      expect(limit).toBe(READABLE.length)
      const index = step
      step += 1
      return index
    })
    expect(ref.toString()).toBe(`R-${READABLE.slice(0, 5)}`)
    expect(RequestReference.fromStored(ref.toString()).equals(ref)).toBe(true)
  })

  it('rejects corrupted stored references with RangeError without echoing input', () => {
    for (const bad of ['', '7KQ2M', 'R-7KQ2', 'R-7KQ2M9', 'R-7kq2m', 'R-7KQ0O', 'R-1ILMN']) {
      expect(() => RequestReference.fromStored(bad)).toThrow(RangeError)
      expect(() => RequestReference.fromStored(bad)).not.toThrow(bad || 'non-empty-only')
    }
  })
})

describe('FR-RSP-015 a reference that somebody types', () => {
  it.each(['R-7KQ2M', '7KQ2M', 'r-7kq2m', ' r - 7kq2m '])('knows %j', (text) => {
    expect(RequestReference.fromTyped(text)?.toString()).toBe('R-7KQ2M')
  })

  it.each(['', 'R-', '7KQ2', '7KQ2MM', 'R-7KQ1M', 'metformin'])('%j is none', (text) => {
    expect(RequestReference.fromTyped(text)).toBeUndefined()
  })
})
