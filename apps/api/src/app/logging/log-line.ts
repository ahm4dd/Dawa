import { cleanText } from './clean-text.js'
import { failureOf, placesOf } from './failure.js'

import type { Failure } from './failure.js'

type Line = Record<string, unknown>

/** A name such as `RoutesResolver`. The framework sometimes puts a whole error in this place. */
const MODULE = /^\w{1,60}$/u
const NAME = /^\w{1,40}$/u
const ROUTE = /^\/v1\/[\w:/-]*$/u

/**
 * What of a line goes into the log (ADR-0019). Everything else is left out, so a new field has to be
 * added here on purpose. Runs before pino, which would take the raw text of an error for `msg`.
 */
export function toLogLine(given: unknown, text: unknown): Line {
  const line = (given instanceof Error ? { err: given } : (given ?? {})) as Line
  const { module, correlationId, method, route, status, durationMs } = line
  const msg = text ?? line['msg']
  return {
    ...(matches(module, MODULE) && { module }),
    ...(typeof correlationId === 'string' && { correlationId }),
    ...(matches(method, /^[A-Z]{3,7}$/u) && { method }),
    ...(matches(route, ROUTE) && { route }),
    ...(typeof status === 'number' && { status }),
    ...(typeof durationMs === 'number' && { durationMs }),
    ...(line['err'] !== undefined && { err: toFailure(line['err']) }),
    msg: typeof msg === 'string' ? cleanText(msg) : 'An error of the framework',
  }
}

const matches = (value: unknown, pattern: RegExp): value is string =>
  typeof value === 'string' && pattern.test(value)

/** Our own code hands over a failure, the framework a whole error. */
function toFailure(given: unknown): Failure {
  const isOurs = typeof given === 'object' && given !== null && !(given instanceof Error)
  if (!isOurs) return failureOf(given)
  const { type, code, message, stack } = given as Partial<Record<keyof Failure, unknown>>
  return {
    type: matches(type, NAME) ? type : 'unknown',
    ...(matches(code, NAME) && { code }),
    ...(typeof message === 'string' && { message: cleanText(message) }),
    stack: typeof stack === 'string' ? placesOf(stack) : '',
  }
}
