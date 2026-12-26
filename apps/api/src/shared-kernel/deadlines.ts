/**
 * Fixed parameters from SRS Appendix B, in minutes: P-03, P-22, P-04, P-63 and P-36. The
 * deadlines of reservations are stored, but nothing acts on them yet (issue 54).
 */
export const DEADLINES = {
  requestOpen: 60,
  confirm: 10,
  hold: 120,
  afterFailedHold: 20,
  invitation: 72 * 60,
} as const

/** P-66: how often a request gets more time because a pharmacy failed a hold. */
export const MAX_REOPENINGS = 3

export const minutesAfter = (start: Date, minutes: number): Date =>
  new Date(start.getTime() + minutes * 60_000)
