import { describe, expect, it } from 'vitest'

import { RequestViews } from './request-views.js'

import type { RequestRepository } from './request.repository.js'
import type { CatalogueService } from '@/modules/catalogue/index.js'
import type { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import type { Parameters } from '@/shared-kernel/parameters.js'

const at = (minute: number): Date => new Date(Date.UTC(2027, 0, 9, 12, minute))
/** Pharmacy 1 answers at minute 1, and so on. The names show when somebody took it back. */
const answered = (number: number, withdrawn?: number) => ({
  pharmacyId: `p${number}`,
  status: 'AVAILABLE' as const,
  answeredAt: at(number),
  withdrawnAt: withdrawn === undefined ? null : at(withdrawn),
})

/** What the patient sees, if ten pharmacies were asked and these answered. */
async function seen(
  answers: ReturnType<typeof answered>[],
  {
    inactive = [],
    before = 5,
    now = 5,
  }: { inactive?: string[]; before?: number; now?: number } = {},
) {
  const row = { id: 'r', paramVersion: 1, medicineId: 'm', askedPharmacies: ids, answers }
  const views = new RequestViews(
    { listForPatient: async () => [row] } as unknown as RequestRepository,
    { cards: async () => new Map([['m', { id: 'm' }]]) } as unknown as CatalogueService,
    {
      cards: async () =>
        new Map(
          ids.map((id) => [
            id,
            { id, number: Number(id.slice(1)), phone: 'secret', isActive: !inactive.includes(id) },
          ]),
        ),
    } as unknown as PharmacyDirectory,
    {
      current: async () => ({ version: 2, visibleAnswers: now }),
      at: async () => ({ version: 1, visibleAnswers: before }),
    } as unknown as Parameters,
  )
  const [view] = await views.listForPatient('patient')
  return view
}
const ids = Array.from({ length: 10 }, (_, index) => `p${index + 1}`)
const numbers = (all: readonly { pharmacy: { number: number } }[] = []): number[] =>
  all.map(({ pharmacy }) => pharmacy.number)

describe('INV-11 FR-RSP-024 the patient sees at most five answers', () => {
  it('never hears of a withdrawn answer that was not shown', async () => {
    const view = await seen([
      ...[1, 2, 3, 4, 5].map((number) => answered(number)),
      answered(6, 20),
      answered(7, 21),
    ])
    expect(numbers(view?.offers)).toEqual([1, 2, 3, 4, 5])
    expect(view?.withdrawn).toEqual([])
    // The number of answers does not say either that somebody had it.
    expect(view).toMatchObject({ asked: 10, answered: 5 })
  })

  it('hears of one that moved up before it was taken back', async () => {
    const view = await seen([
      answered(1, 10),
      ...[2, 3, 4, 5].map((number) => answered(number)),
      answered(6, 20),
      answered(7),
    ])
    expect(numbers(view?.withdrawn)).toEqual([1, 6])
    expect(numbers(view?.offers)).toEqual([2, 3, 4, 5, 7])
  })

  it('hears nothing more than the number of a pharmacy that took it back', async () => {
    const view = await seen([answered(1, 10)])
    expect(view?.withdrawn).toEqual([
      { pharmacy: { id: 'p1', number: 1 }, answeredAt: at(1), withdrawnAt: at(10) },
    ])
  })
})

it('INV-11 does not name them later, when the limit is higher', async () => {
  const answers = [...[1, 2, 3].map((number) => answered(number)), answered(4, 20), answered(5)]
  const more = await seen(answers, { before: 3, now: 5 })
  expect(numbers(more?.offers)).toEqual([1, 2, 3, 5])
  expect(more?.withdrawn).toEqual([])
  const less = await seen([answered(1), answered(2, 20), answered(3)], { before: 5, now: 1 })
  expect(numbers(less?.offers)).toEqual([1])
  expect(less?.withdrawn).toEqual([])
})

it('INV-11 rather says too little than too much after a suspension', async () => {
  const view = await seen([...[1, 2, 3, 4, 5].map((number) => answered(number)), answered(6, 20)], {
    inactive: ['p1'],
  })
  // Nobody knows whether pharmacy 1 was suspended before minute 20 or after it.
  expect(view?.withdrawn).toEqual([])
})

describe('INV-21 a pharmacy that does not take part', () => {
  it('is no offer, and nobody waits for its answer', async () => {
    const view = await seen([answered(1), answered(2)], { inactive: ['p1', 'p3', 'p4'] })
    expect(numbers(view?.offers)).toEqual([2])
    expect(view).toMatchObject({ asked: 10, answered: 4 })
    expect(JSON.stringify(view)).not.toContain('isActive')
  })
})
