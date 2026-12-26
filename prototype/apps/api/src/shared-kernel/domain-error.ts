/** Every business error the server can return, with its HTTP status. The web app translates the code. */
export const ERRORS = {
  'request-invalid': 400,
  'not-found': 404,
  'code-unknown': 404,
  'already-answered': 409,
  'already-reserved': 409,
  'no-pharmacy-available': 409,
  'not-offered': 409,
  'wrong-state': 409,
} as const

export type ErrorCode = keyof typeof ERRORS

/** A broken business rule. The HTTP layer turns it into an RFC 9457 problem. */
export class DomainError extends Error {
  readonly code: ErrorCode

  constructor(code: ErrorCode, detail: string) {
    super(detail)
    this.name = 'DomainError'
    this.code = code
  }
}
