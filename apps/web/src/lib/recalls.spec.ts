import { describe, expect, it } from 'vitest'

import { isRecalled, recallsToShow } from './recalls'

import type { Medicine, RecallNotice } from '@dawa/contracts'

const ALL: RecallNotice = {
  id: '5f0c9b9e-7a57-4d3f-9b0e-0c9a1f6f2a01',
  brand: null,
  batch: null,
  authority: 'Ministry of Health',
  reference: '1',
  issuedOn: '2027-01-02',
}
const BATCH = { ...ALL, batch: 'B12' }
const BRAND = { ...ALL, brand: 'Zorvaqil' }

const medicine = (recalls?: RecallNotice[]): Medicine => ({
  id: 'a',
  name: 'Zorvaqil',
  strength: '',
  form: 'tablet',
  officialForm: '',
  route: '',
  ...(recalls && { recalls }),
})

describe('FR-ADM-042 recalls of a medicine', () => {
  it('only one of all packs takes the medicine away', () => {
    expect(isRecalled(medicine([BATCH, ALL]))).toBe(true)
    expect(isRecalled(medicine([BATCH, BRAND]))).toBe(false)
    expect(isRecalled(medicine())).toBe(false)
    expect(isRecalled(null)).toBe(false)
  })

  it('shows every one of some packs, and beside one of all packs nothing else', () => {
    expect(recallsToShow(medicine([BATCH, BRAND]))).toEqual([BATCH, BRAND])
    expect(recallsToShow(medicine([BATCH, ALL]))).toEqual([ALL])
    expect(recallsToShow(null)).toEqual([])
  })
})
