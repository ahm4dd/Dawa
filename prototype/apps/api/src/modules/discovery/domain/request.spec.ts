import { describe, expect, it } from 'vitest'

import { assertAcceptsAnswers, assertAnswerCanChange, assertNothingReserved } from './request.js'

describe('request', () => {
  it('FR-REQ-044 accepts answers while open and after it is satisfied', () => {
    expect(() => assertAcceptsAnswers('OPEN')).not.toThrow()
    expect(() => assertAcceptsAnswers('SATISFIED')).not.toThrow()
    expect(() => assertAcceptsAnswers('DRAFT')).toThrow('not open')
    expect(() => assertAcceptsAnswers('CLOSED')).toThrow('not open')
  })

  it('FR-REQ-044 FR-REQ-040 can be reserved or closed only while open', () => {
    expect(() => assertNothingReserved('OPEN')).not.toThrow()
    expect(() => assertNothingReserved('SATISFIED')).toThrow('already has a reservation')
    expect(() => assertNothingReserved('DRAFT')).toThrow('not open')
    expect(() => assertNothingReserved('CLOSED')).toThrow('not open')
  })

  it('INV-07 an answer changes only while the request is open, with one reason for all', () => {
    expect(() => assertAnswerCanChange('OPEN')).not.toThrow()
    for (const state of ['DRAFT', 'SATISFIED', 'CLOSED'] as const) {
      expect(() => assertAnswerCanChange(state)).toThrow('This answer cannot change now')
    }
  })
})
