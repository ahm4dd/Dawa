import type { SessionTimes } from '@/modules/identity/domain/policies/session-limits.js'
import type { AccountKind } from '@/shared-kernel/actor.js'

/** Where a person is signed in. */
export interface Place extends SessionTimes {
  readonly id: string
  /** For example "Chrome, Android". */
  readonly device: string | null
}

/** The key in a session's notes for the last use of the passkey (NFR-SEC-13). */
export const CONFIRMED_AT = 'confirmedAt'

/** The sessions of people, and the cookie of this browser. A package does the work (ADR-0025). */
export abstract class Sessions {
  /** Signs this browser in. An older session of the browser ends. */
  abstract start(accountId: string, method: 'passkey' | 'invitation'): Promise<void>
  /** Signs this browser out. */
  abstract end(): Promise<void>
  /** Signs the person out on every device, this one included. */
  abstract endAll(accountId: string): Promise<void>
  /** Signs the person out everywhere but here. */
  abstract endOthers(accountId: string, sessionId: string | null): Promise<void>
  /** False if the person has no such session. */
  abstract endOne(accountId: string, sessionId: string): Promise<boolean>
  abstract list(accountId: string): Promise<Place[]>
  /** Keeps the time, and gives this browser a new token. False if the session has ended. */
  abstract renew(sessionId: string, confirmedAt: Date): Promise<boolean>
  /** Looks at a session without counting as activity. Undefined for an account that is closed. */
  abstract peek(sessionId: string): Promise<(SessionTimes & { kind: AccountKind }) | undefined>
}
