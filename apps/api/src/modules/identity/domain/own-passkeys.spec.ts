import { describe, expect, it } from 'vitest'

import { assertMayRemovePasskey } from './own-passkeys.js'

describe('removing a passkey', () => {
  it('works only for an own one, and never for the last one', () => {
    const [phone, laptop] = [{ id: 'phone' }, { id: 'laptop' }]
    expect(() => assertMayRemovePasskey([phone, laptop], 'phone')).not.toThrow()
    expect(() => assertMayRemovePasskey([phone], 'phone')).toThrow('nobody could sign in')
    expect(() => assertMayRemovePasskey([phone, laptop], 'of-somebody-else')).toThrow('No such')
    expect(() => assertMayRemovePasskey([], 'phone')).toThrow('No such')
  })
})
