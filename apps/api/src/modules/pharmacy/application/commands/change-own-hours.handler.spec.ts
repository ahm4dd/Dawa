import { describe, expect, it } from 'vitest'

import {
  fakeHours,
  fakeReader,
  fakeReservations,
} from '@/modules/pharmacy/application/testing/pharmacy-fakes.js'
import {
  fakeLiveNews,
  fakeParameters,
  fakeTransactions,
} from '@/shared-kernel/testing/kernel-fakes.js'

import { ChangeOwnHoursHandler } from './change-own-hours.handler.js'
import { HoursStep } from './hours-step.js'

import type { HoursChange } from '@/modules/pharmacy/domain/policies/hours.js'
import type { PharmacyState } from '@/modules/pharmacy/domain/policies/licence.js'

const MEMBER = { accountId: 'owner-1', pharmacyId: 'pharmacy-1' }
const NIGHT = [{ opensAt: '22:00', closesAt: '08:00' }]
const CLOSED: HoursChange = { weekdays: [5], hours: [] }

function setup({
  state,
  days = 0,
  differs = true,
}: {
  readonly state?: PharmacyState
  readonly days?: number
  readonly differs?: boolean
}) {
  const steps: string[] = []
  const live = fakeLiveNews()
  const reader = fakeReader({ ...(state && { state }), days })
  const step = new HoursStep(
    fakeHours(steps, differs),
    reader,
    fakeReservations(steps),
    live,
    fakeParameters({ periodsPerDay: 1 }),
  )
  return { steps, live, handler: new ChangeOwnHoursHandler(reader, step, fakeTransactions()) }
}

describe('FR-PHA-015 the owner changes the hours', () => {
  it.each(['VERIFIED', 'PENDING', 'SUSPENDED'] as const)('when it is %s', async (state) => {
    const { handler, steps, live } = setup({ state })
    await handler.execute(MEMBER, CLOSED)
    expect(steps).toEqual(['hours of pharmacy-1 by owner-1', 'tell patients of pharmacy-1'])
    expect(live.published).toEqual([['pharmacy:pharmacy-1']])
  })

  it('and nobody hears of it when it was so already', async () => {
    const { handler, steps, live } = setup({ state: 'VERIFIED', differs: false })
    await handler.execute(MEMBER, CLOSED)
    expect(steps).toEqual(['hours of pharmacy-1 by owner-1'])
    expect(live.published).toEqual([])
  })
})

describe('what is refused before anything is written', () => {
  it.each([
    ['no such pharmacy', {}, CLOSED, 'not-found'],
    ['one that was refused', { state: 'REJECTED' }, CLOSED, 'wrong-state'],
    ['one that has left', { state: 'DEACTIVATED' }, CLOSED, 'wrong-state'],
    [
      'P-35 one more period than there may be',
      { state: 'VERIFIED' },
      { weekdays: [1], hours: [...NIGHT, { opensAt: '09:00', closesAt: '10:00' }] },
      'wrong-hours',
    ],
    [
      'P-35 one more night duty than there may be',
      { state: 'VERIFIED' },
      { day: '2027-01-09', duty: [...NIGHT, { opensAt: '09:00', closesAt: '10:00' }] },
      'wrong-hours',
    ],
    [
      'FR-PHA-016 a day too far away',
      { state: 'VERIFIED', days: 367 },
      { day: '2028-01-11', hours: [] },
      'wrong-hours',
    ],
  ] as const)('%s', async (_, given, change, code) => {
    const { handler, steps, live } = setup(given)
    await expect(handler.execute(MEMBER, change)).rejects.toMatchObject({ code })
    expect(steps).toEqual([])
    expect(live.published).toEqual([])
  })
})
