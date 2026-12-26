import { expect, it } from 'vitest'

import { openingAt } from './opening'

/** Baghdad is three hours ahead of UTC all year. */
const baghdad = (clock: string): Date => new Date(`2027-01-10T${clock}:00+03:00`)

it.each([
  ['08:00', '22:00', '07:59', false, '08:00'],
  ['08:00', '22:00', '08:00', true, '22:00'],
  ['08:00', '22:00', '22:00', false, '08:00'],
  ['16:00', '02:00', '23:30', true, '02:00'],
  ['16:00', '02:00', '01:59', true, '02:00'],
  ['16:00', '02:00', '02:00', false, '16:00'],
])('FR-RSP-021 open from %s to %s, at %s: %s', (opens, closes, clock, open, until) => {
  expect(openingAt({ opens, closes }, baghdad(clock))).toEqual({ open, until })
})
