import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { noteServerTime, serverNow } from './clock'

const NOON = Date.parse('2027-01-10T12:00:00.000Z')
beforeEach(() => vi.useFakeTimers({ now: NOON }))
afterEach(() => {
  noteServerTime('Sun, 10 Jan 2027 12:00:00 GMT', NOON, NOON)
  vi.useRealTimers()
})

it.each([
  ['the phone is an hour late', 'Sun, 10 Jan 2027 13:00:00 GMT', '2027-01-10T13:00:00.000Z'],
  ['the phone is a day early', 'Sat, 09 Jan 2027 12:00:00 GMT', '2027-01-09T12:00:00.000Z'],
  ['nearly the same', 'Sun, 10 Jan 2027 12:00:02 GMT', '2027-01-10T12:00:00.000Z'],
  ['no header', null, '2027-01-10T12:00:00.000Z'],
])('%s', (_, header, expected) => {
  noteServerTime(header, NOON, NOON)
  expect(serverNow().toISOString()).toBe(expected)
})
