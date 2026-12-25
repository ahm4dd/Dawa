import { z } from '@dawa/contracts'
import { Body, createParamDecorator, Param } from '@nestjs/common'

import { DomainError } from '@/shared-kernel/domain-error.js'

import type { ZodType } from '@dawa/contracts'
import type { ExecutionContext, PipeTransform } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'

function check<T>(shape: ZodType<T>, value: unknown): T {
  const result = shape.safeParse(value)
  if (!result.success) throw new DomainError('request-invalid', z.prettifyError(result.error))
  return result.data
}

/** Checks input against the shared contract before a controller sees it. */
export const checked = <T>(shape: ZodType<T>): PipeTransform<unknown, T> => ({
  transform: (value) => check(shape, value),
})

export const JsonBody = <T>(shape: ZodType<T>): ParameterDecorator => Body(checked(shape))

export const IdParam = (name: string): ParameterDecorator => Param(name, checked(z.uuid()))

/**
 * Who is asking. In the demo this is a random ID the browser made up; it proves nothing.
 * The pilot takes the patient from the session instead (ADR-0009).
 */
export const DemoPatient = createParamDecorator((_: unknown, context: ExecutionContext): string =>
  check(z.uuid(), context.switchToHttp().getRequest<FastifyRequest>().headers['x-demo-patient']),
)
