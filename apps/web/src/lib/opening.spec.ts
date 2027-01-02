import { describe, expect, it } from 'vitest'

import { openingAt, weekFrom } from './opening'

/** Baghdad is three hours ahead of UTC all year. 2027-01-10 is a Sunday. */
const at = (moment: string): string =>
  new Date(`${moment.replace(' ', 'T')}:00+03:00`).toISOString()
const period = (from: string | null, until: string | null) => ({
  from: from && at(from),
  until: until && at(until),
})
const now = (moment: string): Date => new Date(at(moment))

describe('FR-RSP-021 whether a pharmacy is open', () => {
  const openings = [
    period('2027-01-10 08:00', '2027-01-10 13:00'),
    period('2027-01-10 16:00', '2027-01-11 02:00'),
  ]
  it.each([
    ['2027-01-10 07:59', false, '2027-01-10 08:00'],
    ['2027-01-10 08:00', true, '2027-01-10 13:00'],
    ['2027-01-10 13:00', false, '2027-01-10 16:00'],
    ['2027-01-11 01:59', true, '2027-01-11 02:00'],
    ['2027-01-11 02:00', false, null],
  ])('at %s: %s', (moment, isOpen, changesAt) => {
    expect(openingAt(openings, now(moment))).toEqual({
      isOpen,
      changesAt: changesAt && at(changesAt),
    })
  })

  it('knows day and night, and never', () => {
    expect(openingAt([period(null, null)], now('2027-01-10 03:00'))).toEqual({
      isOpen: true,
      changesAt: null,
    })
    expect(openingAt([], now('2027-01-10 12:00'))).toEqual({ isOpen: false, changesAt: null })
  })
})

const week = (openings: Parameters<typeof weekFrom>[0], moment = '2027-01-10 12:00') =>
  Object.fromEntries(
    weekFrom(openings, now(moment)).map(({ day, parts }) => [
      day.slice(5),
      parts.map(({ from = '', until = '' }) => `${from}-${until}`).join(' '),
    ]),
  )

describe('the coming week', () => {
  it('has seven days, today first', () => {
    const days = weekFrom([], now('2027-01-10 23:59')).map(({ day }) => day)
    expect(days[0]).toBe('2027-01-10')
    expect(days).toHaveLength(7)
    expect(days.at(-1)).toBe('2027-01-16')
  })

  it('shows a shift over midnight once', () => {
    expect(
      week([
        period('2027-01-09 16:00', '2027-01-10 02:00'),
        period('2027-01-10 16:00', '2027-01-11 02:00'),
        period('2027-01-11 08:00', '2027-01-12 00:00'),
      ]),
    ).toMatchObject({ '01-10': '16:00-02:00', '01-11': '08:00-00:00', '01-12': '' })
  })

  it('says at one in the night that the shift of yesterday still runs', () => {
    const shift = [period('2027-01-09 16:00', '2027-01-10 02:00')]
    expect(week(shift, '2027-01-10 01:00')).toMatchObject({ '01-10': '-02:00' })
    expect(week(shift, '2027-01-10 02:00')).toMatchObject({ '01-10': '' })
    expect(week(shift, '2027-01-09 23:00')).toMatchObject({ '01-09': '16:00-02:00', '01-10': '' })
  })

  it('does not call a day closed on which a shift ends in the morning', () => {
    const night = [
      period('2027-01-10 22:00', '2027-01-11 08:00'),
      period('2027-01-11 16:00', '2027-01-11 22:00'),
    ]
    expect(week(night)).toMatchObject({
      '01-10': '22:00-',
      '01-11': '-08:00 16:00-22:00',
      '01-12': '',
    })
  })

  it('shows what is longer than a day, day by day', () => {
    expect(week([period('2027-01-10 08:00', '2027-01-12 22:00')])).toMatchObject({
      '01-10': '08:00-',
      '01-11': '-',
      '01-12': '-22:00',
      '01-13': '',
    })
    expect(week([period(null, '2027-01-11 00:00')])).toMatchObject({ '01-10': '-', '01-11': '' })
    expect(new Set(Object.values(week([period(null, null)])))).toEqual(new Set(['-']))
  })
})
