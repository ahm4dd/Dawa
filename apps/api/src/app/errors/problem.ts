import { HttpException } from '@nestjs/common'

import { DomainError, ERRORS } from '@/shared-kernel/domain-error.js'

import type { Problem } from '@dawa/contracts'
import type { FastifyReply } from 'fastify'

type Known = Pick<Problem, 'status' | 'code' | 'detail' | 'until' | 'requestId' | 'line'>

/** Every error as an RFC 9457 problem (SAD §11.1). All codes are in docs/guides/errors.md. */
export function toProblem(error: unknown, correlationId: string): Problem {
  const known = describe(error)
  return {
    type: `https://dawa.example/problems/${known.code}`,
    title: known.code,
    ...known,
    instance: `urn:uuid:${correlationId}`,
  }
}

export function sendProblem(reply: FastifyReply, problem: Problem): void {
  if (problem.status === 429 && problem.until) {
    const seconds = Math.ceil((Date.parse(problem.until) - Date.now()) / 1000)
    void reply.header('retry-after', Math.max(seconds, 1))
  }
  void reply.status(problem.status).type('application/problem+json').send(problem)
}

function describe(error: unknown): Known {
  if (error instanceof DomainError) {
    const { code, message, help } = error
    const { until, requestId, line } = help
    return {
      status: ERRORS[code],
      code,
      detail: message,
      ...(until && { until: until.toISOString() }),
      ...(requestId && { requestId }),
      ...(line !== undefined && { line }),
    }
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

/** What a refusal of the database means for whoever asked. */
export const RULES = {
  'INV-01': 'no-pharmacy-available',
  'INV-09': 'not-offered',
  'INV-09 typed name': 'name-controlled',
  'INV-16': 'owner-needed',
  'INV-21': 'pharmacy-not-active',
  'INV-28': 'not-offered',
  'INV-29 requests': 'too-many-open',
  'INV-29 reservations': 'too-many-reserved',
  'FR-ACC-025': 'invitation-invalid',
  'FR-ADM-040': 'request-invalid',
  'FR-ADM-044': 'recall-unchecked',
  'FR-PHA-036': 'forbidden',
  'FR-REQ-003': 'medicine-twice',
  'FR-REQ-017': 'name-not-a-medicine',
  'FR-RSP-025': 'pharmacy-closed',
  // Too late, found out only by the database.
  'NFR-PERF-06': 'wrong-state',
  'P-68': 'too-many-typed-names',
} as const

/** The same for unique indexes: PostgreSQL writes their message, so only the name says which one. */
export const INDEXES = { inv18_one_licence: 'licence-taken' } as const

type Broken = (typeof RULES)[keyof typeof RULES] | (typeof INDEXES)[keyof typeof INDEXES]

/** An error at the end of a transaction comes without the wrapper of a query. */
function ruleBroken(error: Error): Broken | undefined {
  const cause = error.cause instanceof Error ? error.cause : error
  const { message } = cause
  const index = 'constraint' in cause ? String(cause.constraint) : ''
  if (Object.hasOwn(INDEXES, index)) return INDEXES[index as keyof typeof INDEXES]
  const [name = ''] = message.split(':')
  return Object.hasOwn(RULES, name) ? RULES[name as keyof typeof RULES] : undefined
}

/** Fastify puts the status on its own errors, for example for malformed JSON. */
function statusOf(error: unknown): number {
  const status = error instanceof Error && 'statusCode' in error ? error.statusCode : undefined
  return typeof status === 'number' ? status : 500
}
