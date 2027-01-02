import { describe, expect, it } from 'vitest'

import { DomainError } from '@/shared-kernel/domain-error.js'

import { Reservation } from './reservation.js'

import type { ReservationState } from './reservation.js'

const NOW = new Date('2027-01-10T12:00:00Z')
const CODE = 'ABCDEF'
const STATES: readonly ReservationState[] = [
  'PENDING_CONFIRMATION',
  'CONFIRMED',
  'COLLECTED',
  'DECLINED',
  'LAPSED',
  'EXPIRED',
  'NOT_DISPENSED',
  'CANCELLED_BY_PATIENT',
  'CANCELLED_BY_PHARMACY',
]

const DEADLINE = new Date('2027-01-10T11:58:00Z')
const inTime = { at: NOW, endsAt: new Date('2027-01-10T12:05:00Z'), isOver: false }
const tooLate = { at: NOW, endsAt: DEADLINE, isOver: true }

const load = (
  state: ReservationState,
  facts = inTime,
  medicineIds: readonly string[] = ['medicine-1'],
): Reservation =>
  new Reservation(
    {
      id: 'reservation',
      requestId: 'request',
      patientId: 'patient',
      pharmacyId: 'pharmacy',
      state,
      pickupCode: CODE,
      lineIds: ['line'],
      medicineIds,
    },
    facts,
  )

/** The states in which it works. In all others it must refuse with this reason, and change nothing. */
const worksFrom = (act: (reservation: Reservation) => unknown, reason: string) =>
  STATES.filter((state) => {
    const reservation = load(state)
    try {
      act(reservation)
      return true
    } catch (error) {
      const isRight = error instanceof DomainError && error.message.includes(reason)
      if (!isRight || reservation.changes) throw error
      return false
    }
  })
const confirm = (one: Reservation): void =>
  one.confirm('staff', { minutes: 120, reminderMinutes: 20, paramVersion: 7 })
const decline = (one: Reservation): void => one.decline('staff', 'OUT_OF_STOCK')
const refuse = (one: Reservation): void => one.refuse('staff', CODE, 'PRESCRIPTION')
const callOff = (one: Reservation): void => one.callOff('staff', 'OUT_OF_STOCK')

const NOT_RECALLED = { inForce: [], checked: [] }
/** A recall of one batch, and one of all packs. */
const some = (id: string, medicineId = 'medicine-1') => ({ id, medicineId, isWhole: false })
const whole = (id: string, medicineId: string) => ({ id, medicineId, isWhole: true })

describe('reservation', () => {
  it('FR-RES-008 is put aside once, for the time in force now', () => {
    expect(worksFrom(confirm, 'is not waiting')).toEqual(['PENDING_CONFIRMATION'])
    const reservation = load('PENDING_CONFIRMATION')
    confirm(reservation)
    expect(reservation.changes?.to).toEqual({
      state: 'CONFIRMED',
      confirmedBy: 'staff',
      confirmedAt: NOW,
      expiresAt: new Date('2027-01-10T14:00:00Z'),
      remindAt: new Date('2027-01-10T13:40:00Z'),
      paramVersion: 7,
    })
  })

  it('FR-RES-007 is declined only while it waits, with a reason', () => {
    expect(worksFrom(decline, 'is not waiting')).toEqual(['PENDING_CONFIRMATION'])
    const reservation = load('PENDING_CONFIRMATION')
    decline(reservation)
    expect(reservation.changes?.to).toEqual({
      state: 'DECLINED',
      declinedBy: 'staff',
      declineReason: 'OUT_OF_STOCK',
      endedAt: NOW,
    })
  })

  it('INV-15 is collected once, and only with its code', () => {
    expect(
      worksFrom((one) => one.collect('staff', CODE, NOT_RECALLED), 'cannot be used here'),
    ).toEqual(['CONFIRMED'])
    const reservation = load('CONFIRMED')
    expect(() => reservation.collect('staff', 'ABCDEG', NOT_RECALLED)).toThrow(
      'This code cannot be used here',
    )
    reservation.collect('staff', CODE, NOT_RECALLED)
    expect(reservation.changes?.to).toEqual({
      state: 'COLLECTED',
      collectedBy: 'staff',
      collectedAt: NOW,
      checkedRecalls: [],
      keptBack: [],
    })
    expect(() => reservation.collect('staff', CODE, NOT_RECALLED)).toThrow(
      'This code cannot be used here',
    )
  })

  it('FR-ADM-044 is collected only after exactly the recalls in force were checked', () => {
    const reservation = load('CONFIRMED')
    const inForce = [some('recall-1'), some('recall-2')]
    const wrong = [[], ['recall-1'], ['recall-1', 'recall-2', 'ended']]
    for (const checked of wrong) {
      expect(() => reservation.collect('staff', CODE, { inForce, checked })).toThrow(
        'Somebody has to check the packs for a recall first',
      )
    }
    expect(reservation.changes).toBeUndefined()
    reservation.collect('staff', CODE, { inForce, checked: ['recall-2', 'recall-1'] })
    expect(reservation.changes?.to).toMatchObject({
      checkedRecalls: ['recall-1', 'recall-2'],
      keptBack: [],
    })
  })

  it('CR-40 keeps back what is recalled entirely, and hands over the rest', () => {
    const reservation = load('CONFIRMED', inTime, ['medicine-1', 'medicine-2'])
    const inForce = [whole('recall-1', 'medicine-1'), some('recall-2', 'medicine-2')]
    reservation.collect('staff', CODE, { inForce, checked: ['recall-1', 'recall-2'] })
    expect(reservation.changes?.to).toMatchObject({ state: 'COLLECTED', keptBack: ['medicine-1'] })
  })

  it('CR-40 is not collected if all of it is recalled entirely', () => {
    const reservation = load('CONFIRMED', inTime, ['medicine-1', 'medicine-1'])
    const recalled = { inForce: [whole('recall-1', 'medicine-1')], checked: ['recall-1'] }
    expect(() => reservation.collect('staff', CODE, recalled)).toThrow('are recalled')
    // It can still be kept back with a reason.
    refuse(reservation)
    expect(reservation.state).toBe('NOT_DISPENSED')
  })

  it('FR-ADM-044 a wrong code does not say that something was recalled', () => {
    const recalled = { inForce: [some('recall-1')], checked: [] }
    expect(() => load('CONFIRMED').collect('staff', 'ABCDEG', recalled)).toThrow(
      'This code cannot be used here',
    )
  })

  it('FR-RES-022 DR-17 is refused only at the counter, with the code and a kind of reason', () => {
    expect(worksFrom(refuse, 'cannot be used here')).toEqual(['CONFIRMED'])
    const reservation = load('CONFIRMED')
    expect(() => reservation.refuse('staff', 'ABCDEG', 'OTHER')).toThrow('cannot be used here')
    refuse(reservation)
    expect(reservation.changes?.to).toEqual({
      state: 'NOT_DISPENSED',
      refusalReason: 'PRESCRIPTION',
      endedBy: 'staff',
      endedAt: NOW,
    })
  })

  it('FR-RES-023 the patient takes nothing, and the member who recorded it is known', () => {
    expect(worksFrom((one) => one.leave('staff', CODE), 'cannot be used here')).toEqual([
      'CONFIRMED',
    ])
    const reservation = load('CONFIRMED')
    expect(() => reservation.leave('staff', 'ABCDEG')).toThrow('cannot be used here')
    reservation.leave('staff', CODE)
    expect(reservation.changes?.to).toEqual({
      state: 'CANCELLED_BY_PATIENT',
      endedBy: 'staff',
      endedAt: NOW,
    })
  })

  it('FR-RES-020 is called off only after it was set aside, with a reason', () => {
    expect(worksFrom(callOff, 'is not set aside')).toEqual(['CONFIRMED'])
    const reservation = load('CONFIRMED')
    callOff(reservation)
    expect(reservation.changes?.to).toEqual({
      state: 'CANCELLED_BY_PHARMACY',
      cancelReason: 'OUT_OF_STOCK',
      endedBy: 'staff',
      endedAt: NOW,
    })
  })

  it('FR-RES-017 the patient cancels it until it has ended', () => {
    expect(worksFrom((one) => one.cancel(), 'has already ended')).toEqual([
      'PENDING_CONFIRMATION',
      'CONFIRMED',
    ])
  })

  it('INV-21 stops with its pharmacy, unless it has ended before', () => {
    for (const state of STATES) {
      const reservation = load(state)
      const isOpen = state === 'PENDING_CONFIRMATION' || state === 'CONFIRMED'
      expect(reservation.stop()).toBe(isOpen)
      expect(reservation.state).toBe(isOpen ? 'CANCELLED_BY_PHARMACY' : state)
    }
  })

  describe('NFR-PERF-06 after its time', () => {
    it.each([
      ['setting aside', confirm, 'PENDING_CONFIRMATION'],
      ['declining', decline, 'PENDING_CONFIRMATION'],
      [
        'cancelling before it is set aside',
        (one: Reservation) => one.cancel(),
        'PENDING_CONFIRMATION',
      ],
      ['collecting', (one: Reservation) => one.collect('staff', CODE, NOT_RECALLED), 'CONFIRMED'],
      ['refusing', refuse, 'CONFIRMED'],
      ['taking nothing', (one: Reservation) => one.leave('staff', CODE), 'CONFIRMED'],
      ['calling off', callOff, 'CONFIRMED'],
      ['cancelling', (one: Reservation) => one.cancel(), 'CONFIRMED'],
    ] as const)('%s is too late', (_, act, state) => {
      const reservation = load(state, tooLate)
      expect(() => act(reservation)).toThrow(DomainError)
      expect(reservation.changes).toBeUndefined()
    })

    it.each([
      ['FR-RES-010', 'PENDING_CONFIRMATION', 'LAPSED', true],
      ['FR-RES-015', 'CONFIRMED', 'EXPIRED', false],
    ] as const)('%s it ends at its own time: %s to %s', (_, from, to, isFailure) => {
      const reservation = load(from, tooLate)
      expect(reservation.endIfOver()).toBe(true)
      expect(reservation.changes).toEqual({ from, to: { state: to, endedAt: DEADLINE } })
      expect(reservation.endedAt).toEqual(DEADLINE)
      expect(reservation.isFailureOfPharmacy).toBe(isFailure)
      expect(reservation.endIfOver()).toBe(false)
      // Also when the pharmacy stops before the clock has come round.
      const stopped = load(from, tooLate)
      expect(stopped.stop()).toBe(true)
      expect(stopped.state).toBe(to)
    })

    it('does not end before that, or twice', () => {
      for (const state of STATES) {
        expect(load(state).endIfOver()).toBe(false)
        const isOpen = state === 'PENDING_CONFIRMATION' || state === 'CONFIRMED'
        expect(load(state, tooLate).endIfOver()).toBe(isOpen)
      }
    })
  })

  it('counts changes from what was stored last', () => {
    const reservation = load('PENDING_CONFIRMATION')
    confirm(reservation)
    reservation.markStored()
    expect(reservation.changes).toBeUndefined()
    reservation.collect('staff', CODE, NOT_RECALLED)
    expect(reservation.changes).toMatchObject({ from: 'CONFIRMED', to: { state: 'COLLECTED' } })
  })

  it('INV-03 its code cannot be read from outside', () => {
    const reservation = load('CONFIRMED')
    expect(JSON.stringify(reservation)).not.toContain(CODE)
    expect(Object.values(reservation)).not.toContain(CODE)
  })
})
