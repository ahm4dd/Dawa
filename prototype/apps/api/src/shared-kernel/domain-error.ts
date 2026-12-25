/** Every business error the server can return, with its HTTP status. */
export const ERRORS = {
  'request-invalid': 400,
  'not-found': 404,
  'action-not-allowed': 409,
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
