/** FR-PHA-020. A pause without an end lasts until somebody resumes. */
export interface Pause {
  readonly pausedAt: Date | null
  readonly pausedUntil: Date | null
}

/** FR-PHA-021: a pause ends by itself, because every reader compares the time. No timer runs. */
export function isPaused({ pausedAt, pausedUntil }: Pause, now: Date): boolean {
  if (!pausedAt) return false
  return !pausedUntil || pausedUntil > now
}
