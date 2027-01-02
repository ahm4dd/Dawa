import { randomUUID } from 'node:crypto'

import { Catch, Logger } from '@nestjs/common'

import { ActingContext } from '@/app/audit/acting.js'
import { failureOf } from '@/app/logging/failure.js'

import { sendProblem, toProblem } from './problem.js'

import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common'
import type { FastifyReply } from 'fastify'

/** Answers every error with a problem. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  readonly #logger = new Logger('Errors')

  constructor(private readonly context: ActingContext) {}

  catch(error: unknown, host: ArgumentsHost): void {
    // The same number as in the audit record, if the request came that far.
    const correlationId = this.context.current()?.correlationId ?? randomUUID()
    const problem = toProblem(error, correlationId)
    // The cause of an unexpected error stays in the log and never reaches the browser.
    if (problem.status >= 500) {
      this.#logger.error({ msg: 'Unexpected error', correlationId, err: failureOf(error) })
    }
    sendProblem(host.switchToHttp().getResponse<FastifyReply>(), problem)
  }
}
