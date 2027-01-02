/** Western digits in every language (NFR-LOC-03), 24-hour clock, Baghdad time (INV-22). */
const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Baghdad',
})

export const time = (iso: string): string => clock.format(new Date(iso))

const calendar = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'numeric',
  timeZone: 'Asia/Baghdad',
})

const date = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
})

/** For a day without a time, such as `2027-12-31`. It is the same day everywhere. */
export const day = (isoDay: string): string => date.format(new Date(isoDay))

export const dayAndMonth = (moment: Date): string => calendar.format(moment)

export const dayAndTime = (iso: string): string => `${dayAndMonth(new Date(iso))} ${time(iso)}`

/** The first full minute from then on: at "14:20" it is really over. */
export const minuteAfter = (iso: string): string =>
  new Date(Math.ceil(Date.parse(iso) / 60_000) * 60_000).toISOString()

const isoCalendar = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Baghdad',
})

/** The date in Baghdad as `YYYY-MM-DD`. Two of them can be compared as texts. */
export const dateKey = (moment: Date): string => isoCalendar.format(moment)

export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

/** The weekday in Baghdad, as in ISO 8601: 1 is Monday. */
export const weekdayOf = (moment: Date): Weekday =>
  (new Date(dateKey(moment)).getUTCDay() || 7) as Weekday
