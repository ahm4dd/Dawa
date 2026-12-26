import type { AccountKind } from '@/shared-kernel/actor.js'

const HOUR = 3_600_000
const DAY = 24 * HOUR

interface Limits {
  /** Without any request for this long, the session is over. */
  readonly idle: number
  /** After this long it is over in any case. */
  readonly total: number
}

/** SRS NFR-SEC-10, with P-29 for patients. */
export const SESSION_LIMITS: Readonly<Record<AccountKind, Limits>> = {
  patient: { idle: 30 * DAY, total: 180 * DAY },
  staff: { idle: 12 * HOUR, total: 7 * DAY },
  admin: { idle: HOUR / 2, total: 12 * HOUR },
  researcher: { idle: HOUR / 2, total: 12 * HOUR },
}

/** When a session began, and when the person last did something. */
export interface SessionTimes {
  readonly createdAt: Date
  readonly lastActiveAt: Date
}

export function isSessionOver(kind: AccountKind, session: SessionTimes, now: Date): boolean {
  const { idle, total } = SESSION_LIMITS[kind]
  return (
    now.getTime() >= session.createdAt.getTime() + total ||
    now.getTime() >= session.lastActiveAt.getTime() + idle
  )
}
