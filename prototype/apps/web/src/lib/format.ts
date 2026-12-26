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

export const dayAndTime = (iso: string): string => `${calendar.format(new Date(iso))} ${time(iso)}`
