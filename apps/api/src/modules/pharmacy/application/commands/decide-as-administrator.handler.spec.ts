import { describe, expect, it } from 'vitest'

import {
  fakePharmacies,
  fakeReader,
  fakeReservations,
} from '@/modules/pharmacy/application/testing/pharmacy-fakes.js'
import { Pharmacy } from '@/modules/pharmacy/domain/aggregates/pharmacy.js'
import { fakeLiveNews, fakeTransactions } from '@/shared-kernel/testing/kernel-fakes.js'

import { DecideAsAdministratorHandler } from './decide-as-administrator.handler.js'
import { DecisionStep } from './decision-step.js'

import type { PharmacyState } from '@/modules/pharmacy/domain/policies/licence.js'

function setup({
  state,
  differs = true,
}: {
  readonly state?: PharmacyState
  readonly differs?: boolean
}) {
  const steps: string[] = []
  const live = fakeLiveNews()
  const pharmacy =
    state &&
    new Pharmacy({
      id: 'pharmacy-1',
      number: 1,
      state,
      reason: state === 'SUSPENDED' ? 'SAFETY' : null,
      daysLeft: 100,
      licence: { number: 'A-1', authority: 'Example', expiresOn: '2027-12-31' },
      papers: null,
      decidedBy: 'admin-1',
    })
  const pharmacies = fakePharmacies(steps, differs, pharmacy)
  const step = new DecisionStep(
    pharmacies,
    fakeReader({ days: 100 }),
    fakeReservations(steps),
    live,
  )
  const handler = new DecideAsAdministratorHandler(pharmacies, step, fakeTransactions())
  return { steps, live, handler }
}
const suspend = { to: 'suspend', reason: 'SAFETY' } as const

describe('FR-ADM-004 an administrator decides', () => {
  it('SAD §10.5 ends the reservations before the pharmacy is written', async () => {
    const { handler, steps, live } = setup({ state: 'VERIFIED' })
    await handler.execute('admin-2', 'pharmacy-1', suspend)
    expect(steps).toEqual(['end reservations of pharmacy-1', 'save pharmacy-1 as SUSPENDED'])
    expect(live.published).toEqual([['pharmacy:pharmacy-1']])
  })

  it('tells patients when it is back', async () => {
    const { handler, steps } = setup({ state: 'SUSPENDED' })
    await handler.execute('admin-2', 'pharmacy-1', { to: 'reinstate' })
    expect(steps).toEqual(['save pharmacy-1 as VERIFIED', 'tell patients of pharmacy-1'])
  })

  it('does nothing when it is so already', async () => {
    const { handler, steps, live } = setup({ state: 'SUSPENDED' })
    await handler.execute('admin-2', 'pharmacy-1', suspend)
    expect(steps).toEqual([])
    expect(live.published).toEqual([])
  })

  it.each([
    ['no such pharmacy', {}, 'not-found'],
    ['somebody else was faster', { state: 'VERIFIED', differs: false }, 'wrong-state'],
  ] as const)('%s', async (_, given, code) => {
    const { handler, live } = setup(given)
    await expect(handler.execute('admin-2', 'pharmacy-1', suspend)).rejects.toMatchObject({ code })
    expect(live.published).toEqual([])
  })
})
