import { describe, expect, it } from 'vitest'

import { MemoryWrongCodes } from './memory-wrong-codes.js'

const NOON = Date.parse('2027-01-09T12:00:00.000Z')
const after = (minutes: number): Date => new Date(NOON + minutes * 60_000)

/** An attempt some minutes after noon, with a window of 15 minutes. */
const attempt = (minutes: number, { accountId = 'staff-1', most = 5 } = {}) => ({
  accountId,
  at: after(minutes),
  since: after(minutes - 15),
  most,
})

describe('FR-RES-021 P-27 wrong pickup codes', () => {
  it('takes five in 15 minutes, and not the sixth', () => {
    const codes = new MemoryWrongCodes()
    for (const minutes of [0, 1, 2, 3, 4]) expect(codes.take(attempt(minutes))).toBeUndefined()
    expect(codes.take(attempt(5))).toEqual({ oldest: after(0) })
    // To wait too long is no fault: what was refused does not count.
    expect(codes.take(attempt(14.9))).toEqual({ oldest: after(0) })
    expect(codes.take(attempt(15))).toBeUndefined()
    expect(codes.take(attempt(15.5))).toEqual({ oldest: after(1) })
  })

  it('counts each person alone', () => {
    const codes = new MemoryWrongCodes()
    expect(codes.take(attempt(0, { most: 1 }))).toBeUndefined()
    expect(codes.take(attempt(1, { most: 1 }))).toEqual({ oldest: after(0) })
    expect(codes.take(attempt(1, { accountId: 'staff-2', most: 1 }))).toBeUndefined()
  })

  it('forgets what was right, and only that', () => {
    const codes = new MemoryWrongCodes()
    const right = attempt(1, { most: 2 })
    codes.take(attempt(0, { most: 2 }))
    codes.take(right)
    codes.giveBack(right)
    codes.giveBack(right)
    expect(codes.take(attempt(2, { most: 2 }))).toBeUndefined()
    expect(codes.take(attempt(3, { most: 2 }))).toEqual({ oldest: after(0) })
  })

  it('waits for the right one when the limit has become lower', () => {
    const codes = new MemoryWrongCodes()
    for (const minutes of [0, 1, 2, 3]) codes.take(attempt(minutes))
    expect(codes.take(attempt(4, { most: 3 }))).toEqual({ oldest: after(1) })
  })

  it('starts again from nothing in the demo', () => {
    const codes = new MemoryWrongCodes()
    codes.take(attempt(0, { most: 1 }))
    codes.clear()
    expect(codes.take(attempt(1, { most: 1 }))).toBeUndefined()
  })
})
