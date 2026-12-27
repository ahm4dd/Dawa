import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { maskPhones } from './mask-phones.js'

describe('NFR-PRIV-04 phone numbers in the log', () => {
  it.each([
    '07701234567',
    '+9647701234567',
    '009647701234567',
    '0770 123 4567',
    '+964 770-123-4567',
  ])('keeps only the last two digits of %s', (phone) => {
    expect(maskPhones(`{"msg":"calls ${phone}."}`)).toBe('{"msg":"calls •••67."}')
  })

  it('leaves IDs and times alone', () => {
    const ids = Array.from({ length: 2000 }, () => randomUUID()).join(' ')
    const line = `${ids} 2026-12-27T07:01:23.456Z 0771-1234-5678 07701234567890`
    expect(maskPhones(line)).toBe(line)
  })
})
