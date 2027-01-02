import { describe, expect, it } from 'vitest'

import { evaluateSubmission } from './submission.ts'

import type { History, Limits, PastRequest } from './submission.ts'

/** The standard values of SRS Appendix B. */
const LIMITS: Limits = {
  requestsPerDay: 5,
  openRequests: 2,
  sameAgainMinutes: 30,
  medicinesPerWeek: 15,
  notCollectedPerMonth: 3,
}
const NOW = new Date('2027-01-10T12:00:00Z')
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const ago = (ms: number): Date => new Date(NOW.getTime() - ms)
const inTime = (ms: number): Date => new Date(NOW.getTime() + ms)

const asked = (ms: number, ...medicines: string[]): PastRequest => ({
  id: `${ms} ms ago`,
  submittedAt: ago(ms),
  isOpen: false,
  medicines,
})
const open = (ms: number, ...medicines: string[]): PastRequest => ({
  ...asked(ms, ...medicines),
  isOpen: true,
})
const may = (history: Partial<History>, wanted: readonly string[] = ['new'], limits = {}) =>
  evaluateSubmission(
    { requests: [], notCollected: [], ...history },
    wanted,
    { ...LIMITS, ...limits },
    NOW,
  )
const numbered = (count: number, from = 0): string[] =>
  Array.from({ length: count }, (_, index) => `m${from + index}`)

it('somebody who never asked may ask', () => {
  expect(may({})).toBeUndefined()
})

describe('FR-ABU-001 requests in 24 hours', () => {
  const day = [1, 2, 3, 4, 5].map((hours) => asked(hours * HOUR, `m${hours}`))

  it('four before are allowed, five are not', () => {
    expect(may({ requests: day.slice(1) })).toBeUndefined()
    // The oldest was five hours ago.
    expect(may({ requests: day })).toEqual({ rule: 'FR-ABU-001', until: inTime(19 * HOUR) })
  })

  it('one from exactly a day ago does not count any more', () => {
    const four = day.slice(1)
    expect(may({ requests: [...four, asked(DAY, 'old')] })).toBeUndefined()
    expect(may({ requests: [...four, asked(DAY - 1, 'old')] })).toEqual({
      rule: 'FR-ABU-001',
      until: inTime(1),
    })
  })

  it('says when there is room, if the limit was lowered in between', () => {
    expect(may({ requests: day }, ['new'], { requestsPerDay: 2 })).toEqual({
      rule: 'FR-ABU-001',
      until: inTime(22 * HOUR),
    })
  })
})

describe('FR-ABU-002 INV-29 requests at the same time', () => {
  it('one is allowed, two are not, and no time says when', () => {
    expect(may({ requests: [open(HOUR, 'a')] })).toBeUndefined()
    expect(may({ requests: [open(HOUR, 'a'), open(HOUR, 'b')] })).toEqual({ rule: 'FR-ABU-002' })
  })

  it('those that have ended or were opened again do not count', () => {
    expect(may({ requests: [open(HOUR, 'a'), asked(HOUR, 'b'), asked(HOUR, 'c')] })).toBeUndefined()
  })
})

describe('FR-ABU-003 the same medicines again', () => {
  it('not within half an hour, in any order', () => {
    const requests = [asked(30 * MINUTE - 1, 'a', 'b')]
    expect(may({ requests }, ['b', 'a'])).toEqual({
      rule: 'FR-ABU-003',
      until: inTime(1),
      requestId: requests[0]?.id,
    })
  })

  it('after half an hour, or with one medicine more or less', () => {
    expect(may({ requests: [asked(30 * MINUTE, 'a', 'b')] }, ['a', 'b'])).toBeUndefined()
    const requests = [asked(MINUTE, 'a', 'b')]
    expect(may({ requests }, ['a'])).toBeUndefined()
    expect(may({ requests }, ['a', 'b', 'c'])).toBeUndefined()
  })

  it('counts from the last time, and 0 minutes switch it off', () => {
    const requests = [asked(20 * MINUTE, 'a'), asked(5 * MINUTE, 'a')]
    expect(may({ requests }, ['a'])).toEqual({
      rule: 'FR-ABU-003',
      until: inTime(25 * MINUTE),
      requestId: `${5 * MINUTE} ms ago`,
    })
    expect(may({ requests }, ['a'], { sameAgainMinutes: 0 })).toBeUndefined()
  })

  it('is said first, because the patient can look at the other request', () => {
    const requests = [open(MINUTE, 'a'), open(MINUTE, 'b')]
    expect(may({ requests }, ['a'])?.rule).toBe('FR-ABU-003')
  })
})

describe('FR-ABU-004 different medicines in 7 days', () => {
  const week = [
    asked(6 * DAY, ...numbered(5)),
    asked(4 * DAY, ...numbered(5, 5)),
    asked(2 * DAY, ...numbered(4, 10)),
  ]

  it('the fifteenth is allowed, the sixteenth is not', () => {
    expect(may({ requests: week }, ['x'])).toBeUndefined()
    expect(may({ requests: week }, ['x', 'y'])).toEqual({
      rule: 'FR-ABU-004',
      until: inTime(DAY),
    })
  })

  it('the same medicine counts once', () => {
    expect(may({ requests: week }, ['x', 'm0', 'm5'])).toBeUndefined()
  })

  it('waits until enough of them are old', () => {
    expect(may({ requests: week }, ['x'], { medicinesPerWeek: 5 })).toEqual({
      rule: 'FR-ABU-004',
      until: inTime(3 * DAY),
    })
  })

  it('without a time if one request alone has too many', () => {
    expect(may({}, numbered(6), { medicinesPerWeek: 5 })).toEqual({ rule: 'FR-ABU-004' })
  })
})

const missed = (...days: number[]) => ({
  notCollected: days.map((each) => ({ at: ago(each * DAY), pauseDays: 7 })),
})

describe('FR-ABU-020 medicines that were not collected', () => {
  it('twice is allowed, three times in 30 days is a pause of 7 days', () => {
    expect(may(missed(1, 2))).toBeUndefined()
    expect(may(missed(1, 2, 3))).toEqual({ rule: 'FR-ABU-020', until: inTime(6 * DAY) })
  })

  it('the pause ends, also if all three are still younger than 30 days', () => {
    expect(may(missed(7, 8, 9))).toBeUndefined()
  })

  it('a pause is as long as it was when the medicines were reserved', () => {
    const [last, ...before] = missed(1, 2, 3).notCollected
    const notCollected = [...before, ...(last ? [{ ...last, pauseDays: 3 }] : [])]
    expect(may({ notCollected })).toEqual({ rule: 'FR-ABU-020', until: inTime(2 * DAY) })
  })

  it('the third one counts if the first was less than 30 days before it', () => {
    expect(may(missed(1, 2, 31))).toBeUndefined()
    expect(may(missed(1, 2, 30.9))).toEqual({ rule: 'FR-ABU-020', until: inTime(6 * DAY) })
    // By now the first one is older than 30 days. The pause goes on.
    expect(may(missed(6, 7, 35))).toEqual({ rule: 'FR-ABU-020', until: inTime(DAY) })
  })
})

describe('several rules at once', () => {
  const day = [10 * MINUTE, 2 * HOUR, 3 * HOUR, 4 * HOUR, 5 * HOUR].map((ms) => asked(ms, `m${ms}`))
  const same = [`m${10 * MINUTE}`]

  it('names the one that says most, with the time when the last one ends', () => {
    expect(may({ requests: day }, same)).toEqual({
      rule: 'FR-ABU-003',
      // Half an hour after the first of them would be too early: that is the sixth of the day.
      until: inTime(19 * HOUR),
      requestId: `${10 * MINUTE} ms ago`,
    })
  })

  it('no time, when one of them does not end by itself', () => {
    const requests = [open(10 * MINUTE, 'a'), open(HOUR, 'b')]
    expect(may({ requests }, ['a'])).toEqual({
      rule: 'FR-ABU-003',
      requestId: `${10 * MINUTE} ms ago`,
    })
  })
})
