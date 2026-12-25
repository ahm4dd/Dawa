/**
 * Fixed parameters from SRS Appendix B, in minutes. The prototype stores the deadlines but
 * does not act on them; that starts with the pilot (SRS Appendix F).
 */
export const DEADLINES = { requestOpen: 60, confirm: 10, hold: 120 } as const

export const minutesAfter = (start: Date, minutes: number): Date =>
  new Date(start.getTime() + minutes * 60_000)
