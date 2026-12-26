import { dateKey, time } from './format'

import type { PharmacyDetails } from '@dawa/contracts'

type Openings = PharmacyDetails['openings']

const DAY_MS = 24 * 60 * 60_000
const MIDNIGHT = '00:00'
const NIGHT_ENDS = '06:00'

const start = ({ from }: Openings[number]): number =>
  from === null ? Number.NEGATIVE_INFINITY : Date.parse(from)
const end = ({ until }: Openings[number]): number =>
  until === null ? Number.POSITIVE_INFINITY : Date.parse(until)

export interface OpeningState {
  readonly isOpen: boolean
  /** When that changes. Null: not within the coming week. */
  readonly changesAt: string | null
}

/** Compares moments only. Holidays, night duty and midnight are the server's business. */
export function openingAt(openings: Openings, now: Date): OpeningState {
  const at = now.getTime()
  const current = openings.find((each) => start(each) <= at && at < end(each))
  if (current) return { isOpen: true, changesAt: current.until }
  return { isOpen: false, changesAt: openings.find((each) => start(each) > at)?.from ?? null }
}

/** One line of a day. Without `from` and `until` it is the whole day. */
export interface DayPart {
  readonly from?: string
  readonly until?: string
}

export interface OpeningDay {
  /** `YYYY-MM-DD` */
  readonly day: string
  /** Empty: closed. */
  readonly parts: readonly DayPart[]
}

/** What one period means for one day. */
function partOf(period: Openings[number], day: string, now: Date): DayPart | undefined {
  const { from, until } = period
  const firstDay = from === null ? '' : dateKey(new Date(from))
  // A period that ends at midnight ends on the day before.
  const lastDay = until === null ? '9999' : dateKey(new Date(Date.parse(until) - 1))
  if (day < firstDay || day > lastDay) return undefined
  const opens = day === firstDay && from !== null ? time(from) : MIDNIGHT
  const closes = until === null ? MIDNIGHT : time(until)
  // An evening that ends in the night is one thing, "16:00 – 02:00", and stands where it starts.
  const isOneThing =
    end(period) - start(period) < DAY_MS && (firstDay === lastDay || closes <= NIGHT_ENDS)
  if (isOneThing && day === firstDay) return { from: opens, until: closes }
  // At one in the night, "closed today" would be wrong. The evening before, tomorrow is not that.
  if (isOneThing) {
    return day === dateKey(now) && openingAt([period], now).isOpen ? { until: closes } : undefined
  }
  return {
    ...(opens !== MIDNIGHT && { from: opens }),
    ...(day === lastDay && closes !== MIDNIGHT && { until: closes }),
  }
}

/** The coming seven days, today first. */
export function weekFrom(openings: Openings, now: Date): readonly OpeningDay[] {
  return Array.from({ length: 7 }, (_, index) => {
    // Iraq has no summer time, so every day has 24 hours.
    const day = dateKey(new Date(now.getTime() + index * DAY_MS))
    return { day, parts: openings.flatMap((each) => partOf(each, day, now) ?? []) }
  })
}
