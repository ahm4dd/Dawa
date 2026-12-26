import { describe, expect, it } from 'vitest'

import { isPaused } from './pause.js'

const start = new Date('2027-01-05T10:00:00Z')
const end = new Date('2027-01-05T10:15:00Z')

describe('pause', () => {
  it('FR-PHA-020 lasts until its end, or until somebody resumes', () => {
    expect(isPaused({ pausedAt: null, pausedUntil: null }, start)).toBe(false)
    expect(isPaused({ pausedAt: start, pausedUntil: end }, start)).toBe(true)
    expect(isPaused({ pausedAt: start, pausedUntil: null }, new Date('2028-01-01'))).toBe(true)
  })

  it('FR-PHA-021 is over exactly at its end', () => {
    const pause = { pausedAt: start, pausedUntil: end }
    expect(isPaused(pause, new Date(end.getTime() - 1))).toBe(true)
    expect(isPaused(pause, end)).toBe(false)
  })
})
