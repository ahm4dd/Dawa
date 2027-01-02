/** P-36, in minutes. The other times are parameters (see `parameters.ts`). */
export const INVITATION_MINUTES = 72 * 60

export const minutesAfter = (start: Date, minutes: number): Date =>
  new Date(start.getTime() + minutes * 60_000)
