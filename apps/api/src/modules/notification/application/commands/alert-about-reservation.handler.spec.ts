import { expect, it } from 'vitest'

import { fakeNeed } from '@/modules/notification/application/testing/notification-fakes.js'
import {
  fakeJobs,
  fakeParameters,
  fakeTime,
  fakeTransactions,
} from '@/shared-kernel/testing/kernel-fakes.js'

import { AlertAboutReservationHandler } from './alert-about-reservation.handler.js'

import type { AlertStaff } from './alert-staff.js'
import type { Facts } from '@/modules/notification/application/testing/notification-fakes.js'

/** It is 12:00, and a reservation rings again after 2 minutes. */
function makeHandler(facts: Facts) {
  const told: string[] = []
  const jobs = fakeJobs()
  const staff: Partial<AlertStaff> = {
    about: async ({ kind }, expiresAt, round) =>
      void told.push(`${kind} ${round} until ${expiresAt.toISOString().slice(11, 16)}`),
  }
  const handler = new AlertAboutReservationHandler(
    fakeNeed(facts),
    staff as AlertStaff,
    jobs,
    fakeParameters(),
    fakeTime(),
    fakeTransactions(),
  )
  return { handler, told, jobs }
}
const until = (time: string): Facts => ({ until: new Date(`2027-01-09T${time}:00.000Z`) })

it('FR-NOT-016 tells the staff, and comes again after P-67 minutes', async () => {
  const { handler, told, jobs } = makeHandler(until('12:10'))
  await handler.execute('reservation', 'pharmacy')
  expect(told).toEqual(['reservation 1 until 12:02'])
  expect(jobs.added).toEqual([
    {
      name: 'reservation-reminder',
      data: { reservationId: 'reservation', pharmacyId: 'pharmacy', round: '2' },
      from: new Date('2027-01-09T12:02:00.000Z'),
    },
  ])
})

it.each(['12:02', '12:01'])(
  'the last one is good until the end, and no other follows: %s',
  async (end) => {
    const { handler, told, jobs } = makeHandler(until(end))
    await handler.execute('reservation', 'pharmacy', 4)
    expect(told).toEqual([`reservation 4 until ${end}`])
    expect(jobs.added).toEqual([])
  },
)

it('stops when somebody has decided', async () => {
  const { handler, told, jobs } = makeHandler({ until: undefined })
  await handler.execute('reservation', 'pharmacy', 2)
  expect([told, jobs.added]).toEqual([[], []])
})
