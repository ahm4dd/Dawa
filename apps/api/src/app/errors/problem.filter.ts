import { randomUUID } from 'node:crypto'

import { Catch, HttpException, Logger } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { DomainError, ERRORS } from '@/shared-kernel/domain-error.js'

import type { Problem } from '@dawa/contracts'
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common'
import type { FastifyReply } from 'fastify'

type Known = Pick<Problem, 'status' | 'code' | 'detail'>

/** Turns every error into an RFC 9457 problem (SAD §11.1). */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  readonly #logger = new Logger('Errors')

  constructor(private readonly context: ActingContext) {}

  catch(error: unknown, host: ArgumentsHost): void {
    // The same number as in the audit record, if the request came that far.
    const instance = `urn:uuid:${this.context.current()?.correlationId ?? randomUUID()}`
    const known = describe(error)
    // The cause of an unexpected error stays in the log and never reaches the browser.
    if (known.status >= 500) this.#logger.error(instance, reason(error))
    const body: Problem = {
      type: `https://dawa.example/problems/${known.code}`,
      title: known.code,
      ...known,
      instance,
    }
    void host
      .switchToHttp()
      .getResponse<FastifyReply>()
      .status(known.status)
      .type('application/problem+json')
      .send(body)
  }
}

function describe(error: unknown): Known {
  if (error instanceof DomainError) {
    return { status: ERRORS[error.code], code: error.code, detail: error.message }
  }
  // Something else happened between the check and the write, and the database refused.
  const rule = error instanceof Error ? ruleBroken(error) : undefined
  if (rule) return { status: ERRORS[rule], code: rule }
  const status = error instanceof HttpException ? error.getStatus() : statusOf(error)
  if (status === 401) return { status, code: 'signed-out' }
  if (status === 403) return { status, code: 'forbidden' }
  if (status === 404) return { status, code: 'not-found' }
  if (status >= 400 && status < 500) return { status, code: 'request-invalid' }
  return { status: 500, code: 'unexpected' }
}

const RULES = {
  'INV-01': 'no-pharmacy-available',
  'INV-09': 'not-offered',
  'INV-16': 'owner-needed',
  'INV-21': 'pharmacy-not-active',
  'INV-28': 'not-offered',
  'FR-ACC-025': 'invitation-invalid',
  'FR-PHA-036': 'forbidden',
  'FR-RSP-025': 'pharmacy-closed',
} as const

/** An error at the end of a transaction comes without the wrapper of a query. */
function ruleBroken(error: Error): (typeof RULES)[keyof typeof RULES] | undefined {
  const { message } = error.cause instanceof Error ? error.cause : error
  const [name = ''] = message.split(':')
  return name in RULES ? RULES[name as keyof typeof RULES] : undefined
}

/** The database driver's own error, not the wrapper, whose text contains the query values. */
function reason(error: unknown): string | undefined {
  if (!(error instanceof Error)) return String(error)
  return error.cause instanceof Error ? error.cause.stack : error.stack
}

/** Fastify puts the status on its own errors, for example for malformed JSON. */
function statusOf(error: unknown): number {
  const status = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
  return typeof status === 'number' ? status : 500
}
