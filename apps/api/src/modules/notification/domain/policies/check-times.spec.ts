import { describe, expect, it } from 'vitest'

import { checkAt } from './check-times.js'

const at = (time: string): Date => new Date(`2027-01-${time}:00+03:00`)
const due = (since: Date | null, until: Date, hours: number, now: Date): Date[] => {
  const check = checkAt({ since, until }, hours, now)
  return [check.dueAt, check.until]
}

describe('FR-NOT-015 when a check is due', () => {
  it('at the opening, and it is over when the pharmacy closes', () => {
    const [opens, closes] = [at('09T08:00'), at('09T22:00')]
    expect(due(opens, closes, 24, opens)).toEqual([opens, closes])
    expect(due(opens, closes, 24, at('09T21:59'))).toEqual([opens, closes])
  })

  it('again when the proof of the first one gets too old', () => {
    const [opens, closes] = [at('09T08:00'), at('09T22:00')]
    expect(due(opens, closes, 12, at('09T19:59'))).toEqual([opens, at('09T20:00')])
    expect(due(opens, closes, 12, at('09T20:00'))).toEqual([at('09T20:00'), closes])
  })

  it('a night on duty before a normal day is one opening, and a day later comes the next', () => {
    const [opens, closes] = [at('09T08:00'), at('10T22:00')]
    expect(due(opens, closes, 24, at('10T07:59'))).toEqual([opens, at('10T08:00')])
    expect(due(opens, closes, 24, at('10T08:00'))).toEqual([at('10T08:00'), closes])
  })

  it('in the morning if the pharmacy never closes', () => {
    const closes = at('20T00:00')
    expect(due(null, closes, 24, at('09T08:59'))).toEqual([at('08T09:00'), at('09T09:00')])
    expect(due(null, closes, 24, at('09T09:00'))).toEqual([at('09T09:00'), at('10T09:00')])
  })
})
