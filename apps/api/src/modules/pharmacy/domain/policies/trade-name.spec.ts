import { expect, it } from 'vitest'

import { soundsLike } from './trade-name.js'

const shifa = { ckb: 'دەرمانخانەی شیفا', ar: 'صيدلية الشفاء', en: 'Al-Shifa Pharmacy' }

it.each([
  ['the same in one language', { ckb: 'ئازادی', ar: 'صيدلية الشفاء', en: 'Azadi' }, true],
  ['capitals, signs and spaces', { en: ' al shifa  pharmacy' }, true],
  ['the Arabic letter for a Kurdish one', { ckb: 'دەرمانخانەي شيفا' }, true],
  ['a street as well', { en: 'Al-Shifa Pharmacy, Salim Street' }, false],
  ['another number', { en: 'Al-Shifa Pharmacy 2' }, false],
])('FR-PHA-001 two pharmacies with one name: %s', (_, other, expected) => {
  expect(soundsLike(shifa, other)).toBe(expected)
})
