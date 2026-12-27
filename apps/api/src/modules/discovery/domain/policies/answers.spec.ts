import { describe, expect, it } from 'vitest'

import {
  assertAcceptsAnswers,
  assertAnswerCanChange,
  assertAnswerFits,
  assertAnswersAll,
  isGoodNews,
  isPositive,
} from './answers.js'

import type { LineAnswer } from './answers.js'

const answers = (...ids: string[]) => ids.map((lineId) => ({ lineId }))

const some = (packs: number): LineAnswer => ({ status: 'PARTIAL', packs })
const chosen = (packs: number): LineAnswer => ({
  status: 'ALTERNATIVE',
  medicineId: 'b',
  packs,
})

describe('answers', () => {
  it('FR-REQ-044 accepts answers while open and after it is satisfied', () => {
    expect(() => assertAcceptsAnswers({ state: 'OPEN', inTime: true })).not.toThrow()
    expect(() => assertAcceptsAnswers({ state: 'SATISFIED', inTime: true })).not.toThrow()
    expect(() => assertAcceptsAnswers({ state: 'DRAFT', inTime: true })).toThrow('not open')
    expect(() => assertAcceptsAnswers({ state: 'CLOSED', inTime: true })).toThrow('not open')
  })

  it('an answer is for every medicine, once', () => {
    expect(() => assertAnswersAll(['a', 'b'], answers('b', 'a'))).not.toThrow()
    for (const wrong of [['a'], ['a', 'a'], ['a', 'c'], ['a', 'b', 'c'], ['a', 'b', 'b'], []]) {
      expect(() => assertAnswersAll(['a', 'b'], answers(...wrong))).toThrow('needs one answer')
    }
  })

  it('FR-RSP-002 FR-RSP-014 a listed medicine and a typed name take different answers', () => {
    const [there, gone] = [{ status: 'AVAILABLE' }, { status: 'UNAVAILABLE' }] as const
    const words = [{ status: 'UNLISTED' }, { status: 'NOT_ASKABLE' }] as const
    const cases = [
      {
        medicineId: 'a',
        fit: [there, gone, some(1), some(2)],
        not: [some(3), chosen(1), ...words],
      },
      {
        medicineId: null,
        fit: [gone, chosen(1), chosen(3), ...words],
        not: [there, some(1), chosen(4)],
      },
    ]
    for (const { medicineId, fit, not } of cases) {
      const asked = { medicineId, packs: 3 }
      for (const answer of fit) expect(() => assertAnswerFits(asked, answer)).not.toThrow()
      for (const answer of not)
        expect(() => assertAnswerFits(asked, answer)).toThrow('does not fit')
    }
    expect(() => assertAnswerFits({ medicineId: 'a', packs: 1 }, some(1))).toThrow('does not fit')
  })

  it('BR-01 only what can be reserved is positive, and the patient also hears of "unlisted"', () => {
    const all = [
      'AVAILABLE',
      'PARTIAL',
      'ALTERNATIVE',
      'UNLISTED',
      'UNAVAILABLE',
      'NOT_ASKABLE',
    ] as const
    expect(all.filter((each) => isPositive(each))).toEqual(['AVAILABLE', 'PARTIAL', 'ALTERNATIVE'])
    expect(all.filter((each) => isGoodNews(each))).toEqual(all.slice(0, 4))
  })

  it('INV-07 an answer changes only while the request is open, with one reason for all', () => {
    const open = { state: 'OPEN', inTime: true, isHeldHere: false } as const
    expect(() => assertAnswerCanChange(open)).not.toThrow()
    const refused = [
      { ...open, state: 'DRAFT' },
      { ...open, state: 'SATISFIED' },
      { ...open, state: 'CLOSED' },
      { ...open, inTime: false },
      { ...open, isHeldHere: true },
    ] as const
    for (const each of refused) {
      expect(() => assertAnswerCanChange(each)).toThrow('This answer cannot change now')
    }
  })
})
