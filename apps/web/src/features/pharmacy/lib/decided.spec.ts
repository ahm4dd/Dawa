import { expect, it } from 'vitest'

import { decided } from './decided'

it('BR-02 a pharmacy is measured only by what it decided or missed', () => {
  // Nine were made. One still waits, and two ended before the pharmacy could decide.
  const numbers = { made: 9, waiting: 1, otherwise: 2, setAside: 4, declined: 1, lapsed: 1 }
  expect(decided(numbers)).toBe(6)
  expect(decided({ setAside: 0, declined: 0, lapsed: 0 })).toBe(0)
})
