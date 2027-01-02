import { describe, expect, it, vi } from 'vitest'

import {
  fakeJobs,
  fakeLiveNews,
  fakeTime,
  fakeTransactions,
} from '@/shared-kernel/testing/kernel-fakes.js'

import { EndRecallHandler } from './end-recall.handler.js'
import { RecordRecallHandler } from './record-recall.handler.js'

import type { RecallRepository } from '@/modules/catalogue/application/ports/recall.repository.js'

const AT = '2027-01-09T12:00:00.000Z'
const RECALL = {
  medicineId: 'medicine-1',
  brand: null,
  batch: null,
  authority: 'Ministry of Health',
  reference: '12/2027',
  issuedOn: '2027-01-08',
}

const fakeRecalls = ({ isThere = true, isNew = true, isInForce = true } = {}) => {
  const steps: unknown[] = []
  const recalls: RecallRepository = {
    list: async () => [],
    lockMedicine: async (medicineId) => {
      steps.push(`lock ${medicineId}`)
      return isThere
    },
    record: async (recall) => {
      steps.push(recall)
      return isNew ? 'recall-1' : undefined
    },
    holdStill: async () => [],
    medicineInForce: async () => undefined,
    medicineOf: async () => (isThere ? 'medicine-1' : undefined),
    end: async (recall) => {
      steps.push(recall)
      return isInForce
    },
  }
  const live = fakeLiveNews()
  return { recalls, steps, live, jobs: fakeJobs(), told: vi.spyOn(live, 'publishToEveryone') }
}

const recorder = ({ recalls, live, jobs }: ReturnType<typeof fakeRecalls>) =>
  new RecordRecallHandler(recalls, fakeTransactions(), fakeTime(AT), live, jobs)
const ender = ({ recalls, live }: ReturnType<typeof fakeRecalls>) =>
  new EndRecallHandler(recalls, fakeTransactions(), fakeTime(AT), live)

describe('FR-ADM-040 RecordRecallHandler', () => {
  it('locks the medicine first, writes the batch as on the pack, and tells every page', async () => {
    const fakes = fakeRecalls()
    await recorder(fakes).execute('admin-1', { ...RECALL, batch: 'ab ٧' })
    expect(fakes.steps).toEqual([
      'lock medicine-1',
      { ...RECALL, batch: 'AB 7', by: 'admin-1', at: new Date(AT) },
    ])
    // Whoever holds it now hears of it (FR-ADM-044).
    expect(fakes.jobs.added).toMatchObject([
      { name: 'recall-recorded', data: { recallId: 'recall-1' } },
    ])
    expect(fakes.told).toHaveBeenCalledExactlyOnceWith('changed')
  })

  it.each([
    [{ isThere: false }, 'not-found'],
    [{ isNew: false }, 'recalled-already'],
  ])('refuses %o and tells nobody', async (given, code) => {
    const fakes = fakeRecalls(given)
    await expect(recorder(fakes).execute('admin-1', RECALL)).rejects.toMatchObject({ code })
    expect(fakes.told).not.toHaveBeenCalled()
    expect(fakes.jobs.added).toEqual([])
  })

  it('refuses a batch that no pack has, before it asks anybody', async () => {
    const fakes = fakeRecalls()
    await expect(
      recorder(fakes).execute('admin-1', { ...RECALL, batch: 'دفعة' }),
    ).rejects.toMatchObject({ code: 'request-invalid' })
    expect(fakes.steps).toEqual([])
  })
})

describe('FR-ADM-040 EndRecallHandler', () => {
  it('locks the medicine first, and tells every page', async () => {
    const fakes = fakeRecalls()
    await ender(fakes).execute('admin-2', 'recall-1')
    expect(fakes.steps).toEqual([
      'lock medicine-1',
      { id: 'recall-1', by: 'admin-2', at: new Date(AT) },
    ])
    expect(fakes.told).toHaveBeenCalledExactlyOnceWith('changed')
  })

  it.each([
    [{ isThere: false }, 'not-found'],
    [{ isInForce: false }, 'wrong-state'],
  ])('refuses %o and tells nobody', async (given, code) => {
    const fakes = fakeRecalls(given)
    await expect(ender(fakes).execute('admin-2', 'recall-1')).rejects.toMatchObject({ code })
    expect(fakes.told).not.toHaveBeenCalled()
  })
})
