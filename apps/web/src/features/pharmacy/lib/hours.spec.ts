import { describe, expect, it } from 'vitest'

import {
  choiceOf,
  comingDays,
  isOvernight,
  problemOf,
  problemOfChange,
  sameHours,
  startOf,
} from './hours'

import type { OpenPeriod } from '@dawa/contracts'

const periods = (...texts: string[]): OpenPeriod[] =>
  texts.map((text) => {
    const [opensAt = '', closesAt = ''] = text.split('-')
    return { opensAt, closesAt }
  })

describe('FR-PHA-015 the hours of a day in the form', () => {
  it.each(['usual', 'closed', 'wholeDay'] as const)('%s is what it was chosen as', (choice) => {
    expect(choiceOf(startOf(choice))).toBe(choice)
    expect(problemOf(startOf(choice), 1)).toBeNull()
  })

  it('times begin empty, because nobody guesses them', () => {
    expect(choiceOf(startOf('times'))).toBe('times')
    expect(problemOf(startOf('times'), 1)).toBe('missing')
  })

  it.each([
    [['08:00-13:00', '13:00-02:00'], null],
    [['16:00-22:00', '08:00-13:00'], null],
    [['08:00-13:00', '12:59-16:00'], 'overlap'],
    [['22:00-06:00', '23:00-23:30'], 'overlap'],
    [['08:00-08:00', '10:00-11:00'], 'overlap'],
    [['08:00-'], 'missing'],
    // P-35 was higher when this day was stored.
    [['08:00-09:00', '10:00-11:00', '12:00-13:00'], 'tooMany'],
  ])('%s has the problem %s', (texts, problem) => {
    expect(problemOf(periods(...texts), 2)).toBe(problem)
  })

  it('P-35 what nobody has changed is no problem, also if there are more than allowed now', () => {
    const three = periods('08:00-09:00', '10:00-11:00', '12:00-13:00')
    expect(problemOfChange(three, three, 2)).toBeNull()
    expect(problemOfChange(null, three, 2)).toBe('tooMany')
  })

  it('the order does not matter, and closed is not "as usual"', () => {
    const [one, two] = [
      periods('08:00-13:00', '16:00-22:00'),
      periods('16:00-22:00', '08:00-13:00'),
    ]
    expect(sameHours(one, two)).toBe(true)
    expect(sameHours(one, periods('08:00-13:00'))).toBe(false)
    expect(sameHours([], null)).toBe(false)
    expect(sameHours(null, null)).toBe(true)
  })

  it.each([
    ['22:00-08:00', true],
    ['08:00-08:00', true],
    ['08:00-22:00', false],
    ['22:00-', false],
  ])('%s ends on the day after: %s', (text, answer) => {
    expect(periods(text).every((period) => isOvernight(period))).toBe(answer)
  })
})

it('FR-PHA-016 yesterday is shown only while its night may still run', () => {
  const closed = { day: '2027-01-01', hours: [], duty: [] }
  const night = { day: '2027-01-01', hours: null, duty: periods('22:00-08:00') }
  const today = { day: '2027-01-02', hours: [], duty: [] }
  expect(comingDays([closed, night, today], '2027-01-02')).toEqual([night, today])
})
