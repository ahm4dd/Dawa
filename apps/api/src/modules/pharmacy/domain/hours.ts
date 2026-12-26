import { DomainError } from '@/shared-kernel/domain-error.js'

/** `HH:MM` in Asia/Baghdad. Closing at or before opening means the next day, and equal means 24 hours. */
export interface Period {
  readonly opensAt: string
  readonly closesAt: string
}

/** One date that is not as usual (FR-PHA-016). */
export interface SpecialDay {
  /** `YYYY-MM-DD`. A period belongs to the date on which it starts. */
  readonly day: string
  /** Null: the usual hours of that weekday. Empty: closed. */
  readonly hours: readonly Period[] | null
  /** Comes on top of the hours, also when they say closed (FR-PHA-017). */
  readonly duty: readonly Period[]
}

export interface Schedule {
  /** From Monday to Sunday. */
  readonly week: readonly (readonly Period[])[]
  /** From yesterday on, because a shift of yesterday may still run. */
  readonly days: readonly SpecialDay[]
}

/** What does not appear stays as it is. */
export type HoursChange =
  | {
      /** 1 is Monday, 7 is Sunday. */
      readonly weekdays: readonly number[]
      readonly hours: readonly Period[]
    }
  | (Pick<SpecialDay, 'day'> & Partial<SpecialDay>)

/** P-35 */
const MAX_PERIODS = 3
const DAY = 24 * 60

const minutes = (time: string): number => {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return hour * 60 + minute
}

/**
 * Periods of one day that overlap are a typing mistake. Overlapping with the next day or with a duty
 * shift does no harm: what overlaps counts once.
 */
export function assertPeriods(periods: readonly Period[]): void {
  if (periods.length > MAX_PERIODS) {
    throw new DomainError('wrong-hours', `At most ${MAX_PERIODS} periods for one day`)
  }
  const sorted = periods
    .map(({ opensAt, closesAt }) => {
      const [from, until] = [minutes(opensAt), minutes(closesAt)]
      return { from, until: until <= from ? until + DAY : until }
    })
    .toSorted((one, two) => one.from - two.from)
  if (sorted.some(({ from }, index) => from < (sorted[index - 1]?.until ?? 0))) {
    throw new DomainError('wrong-hours', 'These periods of one day overlap')
  }
}

/** Yesterday, because its last shift may still run. A year ahead is far enough for every holiday. */
export function assertNearDay(daysFromToday: number): void {
  if (daysFromToday < -1 || daysFromToday > 366) {
    throw new DomainError('wrong-hours', 'Only days from yesterday to one year ahead')
  }
}
