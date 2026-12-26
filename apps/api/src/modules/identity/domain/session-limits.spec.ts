import { describe, expect, it } from 'vitest'

import { isSessionOver, SESSION_LIMITS } from './session-limits.js'

import type { AccountKind } from '@/shared-kernel/actor.js'

const start = new Date('2027-01-01T00:00:00Z')
const HOUR = 3_600_000

describe('NFR-SEC-10 how long somebody stays signed in', () => {
  it('has the values of the SRS, in hours', () => {
    const hours = Object.entries(SESSION_LIMITS).map(([kind, { idle, total }]) => [
      kind,
      idle / HOUR,
      total / HOUR,
    ])
    expect(hours).toEqual([
      ['patient', 30 * 24, 180 * 24],
      ['staff', 12, 7 * 24],
      ['admin', 0.5, 12],
      ['researcher', 0.5, 12],
    ])
  })

  it.each(['patient', 'staff', 'admin', 'researcher'] as AccountKind[])(
    '%s: over exactly at the end, idle or not',
    (kind) => {
      const { idle, total } = SESSION_LIMITS[kind]
      const isOver = (created: number, active: number, now: number): boolean =>
        isSessionOver(
          kind,
          {
            createdAt: new Date(start.getTime() + created),
            lastActiveAt: new Date(start.getTime() + active),
          },
          new Date(start.getTime() + now),
        )
      expect(isOver(0, 0, idle - 1)).toBe(false)
      expect(isOver(0, 0, idle)).toBe(true)
      expect(isOver(0, total - 1, total - 1)).toBe(false)
      expect(isOver(0, total, total)).toBe(true)
    },
  )
})
