import { describe, expect, it } from 'vitest'

import { assertAcceptsAnswers, assertAnswerCanChange, assertAnswersAll } from './answers.js'

const answers = (...ids: string[]) => ids.map((lineId) => ({ lineId }))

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
