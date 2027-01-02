import { describe, expect, it } from 'vitest'

import {
  fakePharmacies,
  fakeReader,
} from '@/modules/pharmacy/application/testing/pharmacy-fakes.js'
import { fakeTransactions } from '@/shared-kernel/testing/kernel-fakes.js'

import { RegisterAsAdministratorHandler } from './register-as-administrator.handler.js'
import { RegistrationStep } from './registration-step.js'

import type { NewPharmacy } from '@/modules/pharmacy/application/ports/pharmacy.repository.js'

function setup(days: number) {
  const steps: string[] = []
  const step = new RegistrationStep(fakePharmacies(steps), fakeReader({ days }))
  return { steps, handler: new RegisterAsAdministratorHandler(step, fakeTransactions()) }
}

const pharmacy: NewPharmacy = {
  name: { ckb: 'نموونە', ar: 'مثال', en: 'Example' },
  licence: { number: 'A-1', authority: 'Example', expiresOn: '2099-12-31' },
  papers: {
    legalName: 'Example Ltd',
    ownerName: 'Example pharmacist',
    syndicateNumber: 'S-1',
    district: 'Example',
    latitude: 35.56,
    longitude: 45.43,
  },
  addressCkb: 'نموونە',
  addressAr: 'مثال',
  addressEn: 'Example',
  hours: null,
  phone: '+964 000 000 0009',
}

describe('FR-PHA-001 an administrator registers a pharmacy', () => {
  it('on the last day of its licence, and remembers who it was', async () => {
    const { handler, steps } = setup(0)
    await expect(handler.execute('admin-1', pharmacy)).resolves.toBe('pharmacy-2')
    expect(steps).toEqual(['register Example Ltd by admin-1'])
  })

  it('not with a licence that has ended', async () => {
    const { handler, steps } = setup(-1)
    const asked = handler.execute('admin-1', pharmacy)
    await expect(asked).rejects.toMatchObject({ code: 'wrong-state' })
    expect(steps).toEqual([])
  })

  it('not outside Iraq', async () => {
    const { handler, steps } = setup(9)
    const papers = { ...pharmacy.papers, latitude: 45.43, longitude: 35.56 }
    const asked = handler.execute('admin-1', { ...pharmacy, papers })
    await expect(asked).rejects.toMatchObject({ code: 'request-invalid' })
    expect(steps).toEqual([])
  })
})
