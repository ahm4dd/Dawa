import { z } from '@dawa/contracts'
import { applyDecorators, SerializeOptions, SetMetadata } from '@nestjs/common'

import type { ZodType } from '@dawa/contracts'

/** For an address with an ID in it: `@Param('requestId', ID)`. */
export const ID = { schema: z.uuid() } as const

export const ANSWER = 'dawa:answer'

/**
 * What a route answers with. It is checked before it leaves the server: a field that the contract
 * does not know, for example about a patient (INV-03), is not sent.
 *
 * After `@Once()` has saved the work, so keep the answers of commands as small as `done`.
 */
export const Answers = (shape: ZodType): MethodDecorator =>
  applyDecorators(
    SetMetadata(ANSWER, shape),
    // NestJS checks the entries of a list one by one.
    SerializeOptions({ schema: shape instanceof z.ZodArray ? (shape.element as ZodType) : shape }),
  )
