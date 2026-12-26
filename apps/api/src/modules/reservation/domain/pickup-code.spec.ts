import { randomInt } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { createPickupCode, readPickupCode } from './pickup-code.js'

describe('pickup code', () => {
  it('FR-RES-005 has six characters and none that look alike', () => {
    const codes = Array.from({ length: 500 }, () => createPickupCode(randomInt))
    expect(codes.join('')).toMatch(/^[A-HJKMNP-Z2-9]{3000}$/u)
    expect(new Set(codes).size).toBe(500)
  })

  it('uses the whole alphabet', () => {
    expect(createPickupCode(() => 0)).toBe('AAAAAA')
    expect(createPickupCode((limit) => limit - 1)).toBe('999999')
  })

  it('reads small letters, spaces and dashes', () => {
    expect(readPickupCode(' k7m-2xq ')).toBe('K7M2XQ')
  })

  it.each(['', 'K7M2X', 'K7M2XQQ', 'K7M2X0', 'دەوا٢٣'])('refuses %j', (typed) => {
    expect(readPickupCode(typed)).toBeUndefined()
  })
})
