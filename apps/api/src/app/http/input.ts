import { z } from '@dawa/contracts'
import { Body, Param } from '@nestjs/common'

import { DomainError } from '@/shared-kernel/domain-error.js'

import type { ZodType } from '@dawa/contracts'
import type { PipeTransform } from '@nestjs/common'

function check<T>(shape: ZodType<T>, value: unknown): T {
  const result = shape.safeParse(value)
  if (!result.success) throw new DomainError('request-invalid', z.prettifyError(result.error))
  return result.data
}

/** Checks input against the shared contract before a controller sees it. */
export const checked = <T>(shape: ZodType<T>): PipeTransform<unknown, T> & { shape: ZodType } => ({
  transform: (value) => check(shape, value),
  // For the API description.
  shape,
})

export const JsonBody = <T>(shape: ZodType<T>): ParameterDecorator => Body(checked(shape))

export const IdParam = (name: string): ParameterDecorator => Param(name, checked(z.uuid()))
