import { describe, expect, it } from 'vitest'

import { assertAcceptsAnswers, assertCanBeReserved } from './request.js'

describe('request', () => {
  it('FR-REQ-044 accepts answers while open and after it is satisfied', () => {
    expect(() => assertAcceptsAnswers('OPEN')).not.toThrow()
    expect(() => assertAcceptsAnswers('SATISFIED')).not.toThrow()
    expect(() => assertAcceptsAnswers('DRAFT')).toThrow('not open')
  })

  it('FR-REQ-044 can be reserved only while open', () => {
    expect(() => assertCanBeReserved('OPEN')).not.toThrow()
    expect(() => assertCanBeReserved('SATISFIED')).toThrow('already has a reservation')
    expect(() => assertCanBeReserved('DRAFT')).toThrow('not open')
  })
})
