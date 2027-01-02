import { describe, expect, it } from 'vitest'

import { RequestViews } from './request-views.js'

import type { CatalogueService, MedicineFinder } from '@/modules/catalogue/index.js'
import type {
  AnswerRow,
  RequestReader,
} from '@/modules/discovery/application/ports/request-reader.js'
import type { PharmacyDirectory } from '@/modules/pharmacy/index.js'
import type { Parameters } from '@/shared-kernel/parameters.js'

const at = (minute: number): Date => new Date(Date.UTC(2027, 0, 9, 12, minute))
const ids = Array.from({ length: 10 }, (_, index) => `p${index + 1}`)

/** Pharmacy 1 answers at minute 1, and so on. */
const answered = (number: number, more: Partial<AnswerRow> = {}): AnswerRow => ({
  id: `a${number}`,
  lineId: 'l',
  pharmacyId: `p${number}`,
  status: 'AVAILABLE',
  offered: { medicineId: 'm', packs: 1 },
  answeredAt: at(number),
  withdrawnAt: null,
  shownAt: null,
  ...more,
})

interface Situation {
  readonly inactive?: readonly string[]
  /** Answers that a pharmacy takes back before they can be shown. */
  readonly gone?: readonly string[]
  readonly closed?: boolean
  readonly recalled?: readonly { brand: string | null; batch: string | null }[]
}

/** What the patient sees, if ten pharmacies were asked and these answered; and what is noted. */
async function seen(
  answers: AnswerRow[],
  { inactive = [], gone = [], closed, recalled = [] }: Situation = {},
) {
  const row = {
    id: 'r',
    lines: [{ id: 'l', medicineId: 'm', typed: null, packs: 1 }],
    askedPharmacies: ids,
    answers,
    closed: closed === true,
    ended: false,
  }
  const noted: string[] = []
  const views = new RequestViews(
    {
      listForPatient: async () => [row],
      markShown: async (all: readonly string[]) => {
        noted.push(...all)
        return new Set(all.filter((id) => !gone.includes(id)))
      },
    } as unknown as RequestReader,
    {
      cards: async () => new Map([['m', { id: 'm', recalls: recalled }]]),
    } as unknown as CatalogueService,
    {
      cards: async () =>
        new Map(
          ids.map((id) => [
            id,
            {
              id,
              number: Number(id.slice(1)),
              name: id,
              phone: 'secret',
              openings: [{ from: null, until: null }],
              isActive: !inactive.includes(id),
            },
          ]),
        ),
    } as unknown as PharmacyDirectory,
    { current: async () => ({ visibleAnswers: 5 }) } as unknown as Parameters,
    {} as unknown as MedicineFinder,
  )
  const [view] = await views.listForPatient('patient')
  if (!view) throw new Error('Expected a request')
  return { ...view, noted }
}
const numbers = (all: readonly { pharmacy: { number: number } }[]): number[] =>
  all.map(({ pharmacy }) => pharmacy.number)
const six = [1, 2, 3, 4, 5, 6].map((number) => answered(number))

describe('INV-11 FR-RSP-024 the patient sees at most five pharmacies', () => {
  it('notes which offers are shown, and only once', async () => {
    const view = await seen(six)
    expect(numbers(view.offers)).toEqual([1, 2, 3, 4, 5])
    expect(view.noted).toEqual(['a1', 'a2', 'a3', 'a4', 'a5'])
    const again = await seen(six.map((each) => ({ ...each, shownAt: at(9) })))
    expect(again.noted).toEqual([])
  })

  it('never hears of a withdrawn answer that was not shown', async () => {
    const view = await seen([
      ...six.slice(0, 5),
      answered(6, { withdrawnAt: at(20) }),
      answered(7, { withdrawnAt: at(21) }),
    ])
    expect(view.earlierOffers).toEqual([])
    // The number of answers does not say either that somebody had it.
    expect(view).toMatchObject({ asked: 10, answered: 5 })
  })

  it('FR-RSP-013 hears of one that was shown, and only the name of the pharmacy', async () => {
    const view = await seen([answered(1, { shownAt: at(2), withdrawnAt: at(10) })])
    expect(view.earlierOffers).toEqual([
      {
        pharmacy: { id: 'p1', number: 1, name: 'p1' },
        lineId: 'l',
        answeredAt: at(1),
        withdrawnAt: at(10),
      },
    ])
  })

  it('keeps in the history an offer whose place a better one has taken', async () => {
    const view = await seen([...six, answered(9, { shownAt: at(9) })])
    expect(numbers(view.offers)).toEqual([1, 2, 3, 4, 5])
    expect(view.earlierOffers).toMatchObject([{ pharmacy: { number: 9 }, withdrawnAt: null }])
  })

  it('does not show what was taken back while the page was loading', async () => {
    const view = await seen(six, { gone: ['a2'] })
    expect(numbers(view.offers)).toEqual([1, 3, 4, 5])
  })

  it('shows no further pharmacy after the patient has closed the request', async () => {
    const view = await seen([answered(1, { shownAt: at(1) }), answered(2)], { closed: true })
    expect(numbers(view.offers)).toEqual([1])
    expect(view.noted).toEqual([])
  })
})

it('INV-21 nobody is sent to a pharmacy that does not take part, or waits for it', async () => {
  const view = await seen([answered(1), answered(2)], { inactive: ['p1', 'p3'] })
  expect(numbers(view.offers)).toEqual([2])
  expect(view).toMatchObject({ asked: 10, answered: 3 })
})

describe('FR-ADM-042 a medicine that was recalled after the answers', () => {
  const shown = answered(1, { shownAt: at(1) })

  it('has no offers any more, and the pharmacies have still answered', async () => {
    const view = await seen([shown, answered(2)], { recalled: [{ brand: null, batch: null }] })
    expect(view.offers).toEqual([])
    expect(view.noted).toEqual([])
    expect(view).toMatchObject({ asked: 10, answered: 2 })
  })

  it('keeps them if only some packs are recalled', async () => {
    const view = await seen([shown], { recalled: [{ brand: null, batch: 'B12' }] })
    expect(numbers(view.offers)).toEqual([1])
  })
})
