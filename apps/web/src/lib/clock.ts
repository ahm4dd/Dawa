let aheadMs = 0

/** The header `Date` of an answer has whole seconds, and the way takes time. */
const TOLERANCE_MS = 3000

/** A phone whose clock is wrong would show a closed pharmacy as open, and the other way round. */
export function noteServerTime(date: string | null, sentAt: number, receivedAt: number): void {
  const difference = Date.parse(date ?? '') - (sentAt + receivedAt) / 2
  if (Number.isNaN(difference)) return
  aheadMs = Math.abs(difference) > TOLERANCE_MS ? difference : 0
}

/** The time as the server knows it. */
export const serverNow = (): Date => new Date(Date.now() + aheadMs)
