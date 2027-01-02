/** Every business error the server can return, with its HTTP status. See docs/guides/errors.md. */
export const ERRORS = {
  'request-invalid': 400,
  'too-many-packs': 400,
  'too-many-medicines': 400,
  'medicine-twice': 400,
  'name-controlled': 400,
  'name-nearly-controlled': 400,
  'name-not-a-medicine': 400,
  'wrong-hours': 400,
  'push-unknown': 400,
  'signed-out': 401,
  'passkey-refused': 401,
  'forbidden': 403,
  'confirm-first': 403,
  'adults-only': 403,
  'asking-paused': 403,
  'wrong-address': 403,
  'not-found': 404,
  'code-unknown': 404,
  'invitation-invalid': 404,
  'already-answered': 409,
  'already-reserved': 409,
  'last-passkey': 409,
  'name-listed': 409,
  'name-recalled': 409,
  'name-not-blockable': 409,
  'no-pharmacy-available': 409,
  'not-offered': 409,
  'offer-changed': 409,
  'owner-exists': 409,
  'licence-taken': 409,
  'owner-needed': 409,
  'recalled-already': 409,
  'recall-unchecked': 409,
  'all-recalled': 409,
  'asked-already': 409,
  'too-many-open': 409,
  'too-many-reserved': 409,
  'pharmacy-closed': 409,
  'pharmacy-not-active': 409,
  'wrong-state': 409,
  'too-many-devices': 409,
  'key-used': 422,
  'too-many-typed-names': 429,
  'too-many-requests': 429,
  'too-many-tries': 429,
} as const

export type ErrorCode = keyof typeof ERRORS

/** What helps the person who was refused. All of it is only about the person's own requests. */
export interface Help {
  /** The same wish is refused until then. */
  readonly until?: Date
  /** The request that this person has already. */
  readonly requestId?: string
  /** Which line of the question it is about, from 0. */
  readonly line?: number
}

/** A broken business rule. The HTTP layer turns it into an RFC 9457 problem. */
export class DomainError extends Error {
  readonly code: ErrorCode
  readonly help: Help

  constructor(code: ErrorCode, detail: string, help: Help = {}) {
    super(detail)
    this.name = 'DomainError'
    this.code = code
    this.help = help
  }
}
