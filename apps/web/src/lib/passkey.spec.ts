import { expect, it } from 'vitest'

import { toBytes, toText } from './passkey'

it('writes and reads bytes as the server does (base64url)', () => {
  const bytes = Uint8Array.from({ length: 256 }, (_, index) => index)
  const text = toText(bytes.buffer)
  expect(text).toBe(Buffer.from(bytes).toString('base64url'))
  expect(toBytes(text)).toEqual(bytes)
  for (const length of [1, 2, 3]) {
    const part = bytes.slice(253 - length, 253)
    expect(toBytes(toText(part.buffer))).toEqual(part)
  }
})
