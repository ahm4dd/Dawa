import { checkTypedNameBody, done, typedNamesToCheck } from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common'

import { Allow, Me } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers } from '@/app/http/shapes.js'
import { CheckTypedNameHandler } from '@/modules/discovery/application/commands/check-typed-name.handler.js'
import { TypedNameReview } from '@/modules/discovery/application/ports/typed-name-review.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { CheckTypedNameBody, Done, TypedNameToCheck } from '@dawa/contracts'

/** What patients have typed, for administrators (FR-CAT-021). Without who, where and when. */
@Controller('v1/typed-names')
@Allow('catalogue.manage')
export class TypedNameController {
  constructor(
    private readonly names: TypedNameReview,
    private readonly check: CheckTypedNameHandler,
  ) {}

  @Get()
  @Answers(typedNamesToCheck)
  async list(): Promise<TypedNameToCheck[]> {
    return (await this.names.waiting()).map(({ key, name, strength, form, times, isReported }) => ({
      key,
      name,
      strength,
      form,
      times,
      isReported,
    }))
  }

  @Post('check')
  @HttpCode(200)
  @Once()
  @Answers(done)
  async checked(
    @Me() actor: Actor,
    @Body({ schema: checkTypedNameBody }) { key }: CheckTypedNameBody,
  ): Promise<Done> {
    await this.check.execute(actor.accountId, key)
    return { done: true }
  }
}
