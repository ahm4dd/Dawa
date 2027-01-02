import { describe, expect, it } from 'vitest'

import {
  fakePharmacies,
  fakeReader,
  fakeReservations,
} from '@/modules/pharmacy/application/testing/pharmacy-fakes.js'
import { fakeLiveNews, fakeTransactions } from '@/shared-kernel/testing/kernel-fakes.js'

import { ChangeDetailsHandler } from './change-details.handler.js'

import type { PharmacyState } from '@/modules/pharmacy/domain/policies/licence.js'

const DETAILS = {
  name: { ckb: 'دەرمانخانەی بەهار', ar: 'صيدلية الربيع', en: 'Spring Pharmacy' },
  addressCkb: 'شەقامی نموونە 9',
  addressAr: 'شارع المثال 9',
  addressEn: '9 Example Street',
  phone: '+964 000 000 0009',
}

function setup({
  state,
  differs = true,
}: {
  readonly state?: PharmacyState
  readonly differs?: boolean
}) {
  const steps: string[] = []
  const live = fakeLiveNews()
  const handler = new ChangeDetailsHandler(
    fakePharmacies(steps, differs),
    fakeReader(state ? { state } : {}),
    fakeReservations(steps),
    fakeTransactions(),
    live,
  )
  return { steps, live, handler }
}

describe('FR-PHA-018 the owner changes what patients read', () => {
  it.each(['VERIFIED', 'PENDING', 'SUSPENDED'] as const)('when it is %s', async (state) => {
    const { handler, steps, live } = setup({ state })
    await handler.execute('pharmacy-1', DETAILS)
    expect(steps).toEqual(['details of pharmacy-1', 'tell patients of pharmacy-1'])
    expect(live.published).toEqual([['pharmacy:pharmacy-1']])
  })

  it('and nobody hears of it when it was so already', async () => {
    const { handler, steps, live } = setup({ state: 'VERIFIED', differs: false })
    await handler.execute('pharmacy-1', DETAILS)
    expect(steps).toEqual(['details of pharmacy-1'])
    expect(live.published).toEqual([])
  })

  it.each([
    ['no such pharmacy', {}, 'not-found'],
    ['one that was refused', { state: 'REJECTED' }, 'wrong-state'],
    ['one that has left', { state: 'DEACTIVATED' }, 'wrong-state'],
  ] as const)('not for %s', async (_, given, code) => {
    const { handler, steps } = setup(given)
    await expect(handler.execute('pharmacy-1', DETAILS)).rejects.toMatchObject({ code })
    expect(steps).toEqual([])
  })
})
