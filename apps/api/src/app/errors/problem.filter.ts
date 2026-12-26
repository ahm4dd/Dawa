import { randomUUID } from 'node:crypto'

import { Catch, HttpException, Logger } from '@nestjs/common'

import { DomainError, ERRORS } from '@/shared-kernel/domain-error.js'

import type { Problem } from '@dawa/contracts'
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common'
import type { FastifyReply } from 'fastify'

type Known = Pick<Problem, 'status' | 'code' | 'detail'>

/** Turns every error into an RFC 9457 problem (SAD §11.1). */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  readonly #logger = new Logger('Errors')

  catch(error: unknown, host: ArgumentsHost): void {
    const instance = `urn:uuid:${randomUUID()}`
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
  // Somebody asked, answered or reserved while the medicine was being blocked.
  if (
    error instanceof Error &&
    error.cause instanceof Error &&
    error.cause.message.startsWith('INV-09')
  ) {
    return { status: 409, code: 'not-offered' }
  }
  const status = error instanceof HttpException ? error.getStatus() : statusOf(error)
  if (status === 404) return { status, code: 'not-found' }
  if (status >= 400 && status < 500) return { status, code: 'request-invalid' }
  return { status: 500, code: 'unexpected' }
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
