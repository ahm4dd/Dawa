import { describe, expect, it } from 'vitest'

import { DEADLINES, minutesAfter } from './deadlines.js'

describe('deadlines', () => {
  it('P-03, P-22, P-04 and P-63 have the values of SRS Appendix B', () => {
    expect(DEADLINES).toEqual({ requestOpen: 60, confirm: 10, hold: 120, afterFailedHold: 20 })
  })

  it('counts minutes across midnight', () => {
    expect(minutesAfter(new Date('2027-01-09T23:30:00Z'), 60).toISOString()).toBe(
      '2027-01-10T00:30:00.000Z',
    )
  })
})
