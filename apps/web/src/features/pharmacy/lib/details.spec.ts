import { changedDetails } from '@dawa/contracts'
import { expect, it } from 'vitest'

import { isOtherThan } from './details'

const now = {
  name: { ckb: 'نموونە', ar: 'مثال', en: 'Example' },
  address: { ckb: 'شەقام', ar: 'شارع', en: 'Street' },
  phone: '0770 123 4567',
}

it.each([
  ['nothing', now, false],
  ['only spaces', { ...now, name: { ...now.name, en: ' Example  ' } }, false],
  ['the digits of another keyboard', { ...now, phone: '٠٧٧٠ ١٢٣ ٤٥٦٧' }, false],
  ['a name in one language', { ...now, name: { ...now.name, ar: 'آخر' } }, true],
  ['an address in one language', { ...now, address: { ...now.address, ckb: 'گۆڕەپان' } }, true],
  ['the phone number', { ...now, phone: '0770 123 4568' }, true],
])('FR-PHA-018 saves only what is new: %s', (_, typed, expected) => {
  expect(isOtherThan(now, changedDetails.parse(typed))).toBe(expected)
})
