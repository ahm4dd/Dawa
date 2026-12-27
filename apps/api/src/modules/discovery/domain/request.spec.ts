import { describe, expect, it } from 'vitest'

import {
  assertAcceptsAnswers,
  assertAnswerCanChange,
  assertAnswersAll,
  assertCanBeAsked,
  assertHasFreeMedicine,
} from './request.js'

const LIMITS = { lines: 3, packs: 10 }
const wanted = (...ids: string[]) => ids.map((medicineId) => ({ medicineId, packs: 1 }))
const answers = (...ids: string[]) => ids.map((lineId) => ({ lineId }))

describe('request', () => {
  it('FR-REQ-001 has at least one medicine and not more than the limit', () => {
    expect(() => assertCanBeAsked(wanted('a', 'b', 'c'), LIMITS)).not.toThrow()
    expect(() => assertCanBeAsked([], LIMITS)).toThrow('at least one')
    expect(() => assertCanBeAsked(wanted('a', 'b', 'c', 'd'), LIMITS)).toThrow('At most 3')
  })

  it('FR-REQ-002 FR-REQ-003 no line has too many packs, and no medicine comes twice', () => {
    const many = [...wanted('a'), { medicineId: 'b', packs: 11 }]
    expect(() => assertCanBeAsked(many, LIMITS)).toThrow('At most 10 packs')
    expect(() => assertCanBeAsked(wanted('a', 'b', 'a'), LIMITS)).toThrow('twice')
  })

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

  it('FR-REQ-044 FR-REQ-040 can be reserved or closed only while a medicine is free', () => {
    expect(() => assertHasFreeMedicine('OPEN')).not.toThrow()
    expect(() => assertHasFreeMedicine('SATISFIED')).toThrow('is reserved')
    expect(() => assertHasFreeMedicine('HOLDING')).toThrow('is reserved')
    expect(() => assertHasFreeMedicine('DRAFT')).toThrow('not open')
    expect(() => assertHasFreeMedicine('CLOSED')).toThrow('not open')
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
