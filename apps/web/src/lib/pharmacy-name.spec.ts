import i18next from 'i18next'
import { beforeAll, expect, it } from 'vitest'

import { nameOfPharmacy } from './pharmacy-name'

beforeAll(async () => {
  await i18next.init({ lng: 'en', resources: {} })
})

const pharmacy = {
  name: { ckb: 'دەرمانخانەی شەقام 12', ar: 'صيدلية Example (2)', en: 'Example 12' },
}

it('NFR-LOC-02 a name in Arabic letters on the English page', async () => {
  await i18next.changeLanguage('en')
  const name = { ...pharmacy.name, en: 'Azadi (ئازادی)' }
  expect(nameOfPharmacy({ name })).toBe('\u2068Azadi (ئازادی)\u2069')
})

it.each([
  ['en', 'Example 12'],
  ['ckb', 'دەرمانخانەی شەقام 12'],
  // Without the signs the bracket would stand on the wrong side.
  ['ar', '\u2068صيدلية Example (2)\u2069'],
])('FR-PHA-001 NFR-LOC-02 the name in the language of the page: %s', async (language, expected) => {
  await i18next.changeLanguage(language)
  expect(nameOfPharmacy(pharmacy)).toBe(expected)
})
