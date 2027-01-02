import type { OpenPeriod, PharmacyHours } from '@dawa/contracts'

/** The week begins on Saturday here. The numbers are those of ISO 8601. */
export const WEEK = [6, 7, 1, 2, 3, 4, 5] as const
export type Weekday = (typeof WEEK)[number]

/** Null: as usual on that weekday. */
export type Hours = readonly OpenPeriod[] | null
export type Choice = 'usual' | 'closed' | 'wholeDay' | 'times'

const MIDNIGHT = '00:00'
const DAY = 24 * 60
const WHOLE_DAY: Hours = [{ opensAt: MIDNIGHT, closesAt: MIDNIGHT }]
export const EMPTY: OpenPeriod = { opensAt: '', closesAt: '' }

export function choiceOf(hours: Hours): Choice {
  if (hours === null) return 'usual'
  if (hours.length === 0) return 'closed'
  return sameHours(hours, WHOLE_DAY) ? 'wholeDay' : 'times'
}

/** What a choice begins with. Nobody guesses the times. */
export const startOf = (choice: Choice): Hours =>
  ({ usual: null, closed: [], wholeDay: WHOLE_DAY, times: [EMPTY] })[choice]

const inOrder = (hours: readonly OpenPeriod[]): string =>
  hours
    .map(({ opensAt, closesAt }) => `${opensAt}-${closesAt}`)
    .toSorted()
    .join(',')

export const sameHours = (one: Hours, two: Hours): boolean =>
  one === null || two === null ? one === two : inOrder(one) === inOrder(two)

/** It ends on the day after. */
export const isOvernight = ({ opensAt, closesAt }: OpenPeriod): boolean =>
  opensAt !== '' && closesAt !== '' && closesAt <= opensAt

const minutes = (time: string): number => {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return hour * 60 + minute
}

/** What still has to be corrected. The server checks it again. `most` is P-35, which can get lower. */
export function problemOf(hours: Hours, most: number): 'missing' | 'overlap' | 'tooMany' | null {
  const periods = hours ?? []
  if (periods.length > most) return 'tooMany'
  if (periods.some(({ opensAt, closesAt }) => !opensAt || !closesAt)) return 'missing'
  const sorted = periods
    .map((period) => {
      const from = minutes(period.opensAt)
      return { from, until: minutes(period.closesAt) + (isOvernight(period) ? DAY : 0) }
    })
    .toSorted((one, two) => one.from - two.from)
  const overlaps = sorted.some(({ from }, index) => from < (sorted[index - 1]?.until ?? 0))
  return overlaps ? 'overlap' : null
}

/** Only what is sent: P-35 may be lower by now than when the rest was stored. */
export const problemOfChange = (
  stored: Hours,
  hours: Hours,
  most: number,
): ReturnType<typeof problemOf> => (sameHours(stored, hours) ? null : problemOf(hours, most))

/** Those from today on, and yesterday while one of its nights may still run. */
export const comingDays = (days: PharmacyHours['days'], today: string): PharmacyHours['days'] =>
  days.filter(
    ({ day, hours, duty }) =>
      day >= today || [...(hours ?? []), ...duty].some((period) => isOvernight(period)),
  )
