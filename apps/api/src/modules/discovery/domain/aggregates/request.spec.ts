import { describe, expect, it } from 'vitest'

import { assertCanBeAsked, Request } from './request.js'

import type { Facts, RequestState, StoredRequest } from './request.js'

const LIMITS = { lines: 3, packs: 10 }
const wanted = (...ids: string[]) => ids.map((medicineId) => ({ medicineId, packs: 1 }))

const NOW = new Date('2027-01-10T12:00:00Z')
const inMinutes = (minutes: number): Date => new Date(NOW.getTime() + minutes * 60_000)

/** A request with one free medicine, that was never reserved, and an hour left. */
function load(
  state: RequestState,
  facts: Partial<Facts> = {},
  stored: Partial<StoredRequest> = {},
): Request {
  return new Request(
    {
      id: 'request',
      patientId: 'patient',
      paramVersion: 1,
      state,
      closedByPatient: false,
      expiresAt: state === 'DRAFT' ? null : inMinutes(facts.isOver ? -1 : 60),
      reopened: 0,
      ...stored,
    },
    {
      isOver: false,
      at: NOW,
      hasFreeMedicine: true,
      hasActiveReservation: false,
      wasReserved: false,
      ...facts,
    },
  )
}
const held = { hasActiveReservation: true, wasReserved: true }

describe('request', () => {
  it('FR-REQ-001 has at least one medicine and not more than the limit', () => {
    expect(() => assertCanBeAsked(wanted('a', 'b', 'c'), LIMITS)).not.toThrow()
    expect(() => assertCanBeAsked([], LIMITS)).toThrow('at least one')
    expect(() => assertCanBeAsked(wanted('a', 'b', 'c', 'd'), LIMITS)).toThrow('At most 3')
  })

  it('FR-REQ-002 FR-REQ-003 no line has too many packs, and no medicine comes twice', () => {
    const many = [...wanted('a'), { medicineId: 'b', packs: 11 }]
    expect(() => assertCanBeAsked(many, LIMITS)).toThrow('At most 10 packs')
    expect(() => assertCanBeAsked(wanted('a', 'b', 'a'), LIMITS)).toThrow('twice')
  })

  it('FR-REQ-044 FR-REQ-040 can be reserved or closed only while a medicine is free', () => {
    for (const act of [
      (request: Request) => request.assertHasFreeMedicine(),
      (request: Request) => request.close(),
    ]) {
      expect(() => act(load('OPEN'))).not.toThrow()
      expect(() => act(load('SATISFIED'))).toThrow('is reserved')
      expect(() => act(load('HOLDING'))).toThrow('is reserved')
      expect(() => act(load('DRAFT'))).toThrow('not open')
      expect(() => act(load('CLOSED'))).toThrow('not open')
      expect(() => act(load('EXPIRED'))).toThrow('not open')
    }
  })

  it('FR-REQ-040 says who has closed it', () => {
    const request = load('OPEN')
    request.close()
    expect(request.changes).toEqual({
      from: { state: 'OPEN', reopened: 0 },
      to: { state: 'CLOSED', closedByPatient: true },
    })
  })

  describe('FR-REQ-042 when its time is over', () => {
    it.each([
      ['EXPIRED', 'was never reserved', {}],
      ['CLOSED', 'was reserved, but nothing waits any more', { wasReserved: true }],
      ['HOLDING', 'has a reservation that still waits', held],
    ] as const)('is %s if it %s', (state, _, facts) => {
      for (const before of ['OPEN', 'SATISFIED'] as const) {
        const request = load(before, { ...facts, isOver: true })
        request.endIfOver()
        expect(request.state).toBe(state)
        const settled = load(before, { ...facts, isOver: true })
        settled.settle()
        expect(settled.state).toBe(state)
      }
    })

    it('stays as it is with time left, or if it has ended before', () => {
      for (const [state, isOver] of [
        ['OPEN', false],
        ['SATISFIED', false],
        ['DRAFT', false],
        ['HOLDING', true],
        ['CLOSED', true],
        ['EXPIRED', true],
      ] as const) {
        const request = load(state, { isOver })
        request.endIfOver()
        expect(request.changes).toBeUndefined()
      }
    })
  })

  it('FR-REQ-041 follows its reservations', () => {
    for (const before of ['OPEN', 'SATISFIED'] as const) {
      const full = load(before, { ...held, hasFreeMedicine: false })
      full.settle()
      expect(full.state).toBe('SATISFIED')
      const free = load(before, held)
      free.settle()
      expect(free.state).toBe('OPEN')
    }
  })

  it('FR-REQ-042 a request that only waited is closed with its last reservation', () => {
    const waiting = load('HOLDING', { ...held, isOver: true })
    waiting.settle()
    expect(waiting.state).toBe('HOLDING')
    const done = load('HOLDING', { isOver: true, wasReserved: true })
    done.settle()
    expect(done.state).toBe('CLOSED')
    for (const state of ['DRAFT', 'CLOSED', 'EXPIRED'] as const) {
      const over = load(state)
      over.settle()
      expect(over.changes).toBeUndefined()
    }
  })

  describe('FR-REQ-045 when a pharmacy fails', () => {
    const failed = { wasReserved: true }

    it('opens again with more time', () => {
      for (const [state, isOver, left] of [
        ['HOLDING', true, -5],
        ['OPEN', false, 3],
        ['SATISFIED', false, 3],
      ] as const) {
        const request = load(state, { ...failed, isOver }, { expiresAt: inMinutes(left) })
        request.openAgain(15, 3)
        expect(request.changes).toEqual({
          from: { state, reopened: 0 },
          to: { ...(state !== 'OPEN' && { state: 'OPEN' }), expiresAt: inMinutes(15), reopened: 1 },
        })
      }
    })

    it('counts only if the patient gets more time', () => {
      for (const left of [15, 40]) {
        const request = load('SATISFIED', failed, { expiresAt: inMinutes(left) })
        request.openAgain(15, 3)
        expect(request.changes?.to).toEqual({ state: 'OPEN' })
      }
    })

    it('counts from when it happened, and gives nothing if that was long ago', () => {
      const noticed = load('HOLDING', { ...failed, isOver: true })
      noticed.openAgain(15, 3, inMinutes(-4))
      expect(noticed.changes?.to).toEqual({ state: 'OPEN', expiresAt: inMinutes(11), reopened: 1 })
      const late = load('HOLDING', { ...failed, isOver: true })
      late.openAgain(15, 3, inMinutes(-15))
      expect(late.changes?.to).toEqual({ state: 'CLOSED' })
    })

    it('stops at the limit', () => {
      const request = load('HOLDING', { ...failed, isOver: true }, { reopened: 3 })
      request.openAgain(15, 3)
      expect(request.changes?.to).toEqual({ state: 'CLOSED' })
      const short = load('SATISFIED', failed, { expiresAt: inMinutes(3), reopened: 3 })
      short.openAgain(15, 3)
      expect(short.changes?.to).toEqual({ state: 'OPEN' })
    })

    it('never opens a request that is over', () => {
      for (const state of ['CLOSED', 'EXPIRED', 'DRAFT'] as const) {
        const request = load(state, failed)
        request.openAgain(15, 3)
        expect(request.changes).toBeUndefined()
      }
    })

    it('has time again after that', () => {
      const request = load('HOLDING', { ...failed, isOver: true })
      request.openAgain(15, 3)
      request.settle()
      request.endIfOver()
      expect(request.state).toBe('OPEN')
    })
  })

  it('counts changes from what was stored last', () => {
    const request = load('OPEN', { ...held, isOver: true })
    request.endIfOver()
    expect(request.changes?.to).toEqual({ state: 'HOLDING' })
    request.markStored()
    expect(request.changes).toBeUndefined()
    request.openAgain(15, 3)
    expect(request.changes).toMatchObject({ from: { state: 'HOLDING' }, to: { state: 'OPEN' } })
  })
})
