import { expect, it } from 'vitest'

import { isForChildren } from './brand.js'

it.each(['Panadol Baby', 'Calpol Six Plus', 'Singulair Paediatric', 'Hidrasec Infants'])(
  'H-01 %s is for children',
  (brand) => {
    expect(isForChildren(brand)).toBe(true)
  },
)

it.each(['Panadol', 'Augmentin', 'Nexium', 'Kidrolase'])('%s is for everybody', (brand) => {
  expect(isForChildren(brand)).toBe(false)
})
