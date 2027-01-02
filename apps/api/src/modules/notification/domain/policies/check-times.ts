const HOUR_MS = 3_600_000

/** 9:00 in Baghdad, where the clocks never change. For a pharmacy that never closes. */
const SOME_MORNING = Date.parse('2026-01-01T06:00:00Z')

interface OpenTime {
  /** Null: it never closes. */
  readonly since: Date | null
  readonly until: Date
}

/**
 * When the newest check of an open pharmacy was due, and until when it is worth something (FR-NOT-015):
 * at its opening, and again each time that the proof of the check before gets too old.
 */
export function checkAt(
  { since, until }: OpenTime,
  hours: number,
  now: Date,
): { readonly dueAt: Date; readonly until: Date } {
  const first = since?.getTime() ?? SOME_MORNING
  const step = hours * HOUR_MS
  const dueAt = first + Math.floor((now.getTime() - first) / step) * step
  return { dueAt: new Date(dueAt), until: new Date(Math.min(until.getTime(), dueAt + step)) }
}
