import { changeParameterBody, done, parameterChanges, parameterList } from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common'

import { Allow, Me, RecentlyConfirmed } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers } from '@/app/http/shapes.js'
import { ChangeParameterHandler } from '@/modules/administration/application/commands/change-parameter.handler.js'
import { ParameterViews } from '@/modules/administration/application/queries/parameter-views.js'
import {
  toParameterChange,
  toParameterList,
} from '@/modules/administration/interface/mappers/parameter-mappers.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { ChangeParameterBody, Done, ParameterChange, ParameterList } from '@dawa/contracts'

/** Limits and times for everyone (FR-ADM-020 to 022). */
@Controller('v1/parameters')
@Allow('parameters.manage')
export class ParameterController {
  constructor(
    private readonly views: ParameterViews,
    private readonly change: ChangeParameterHandler,
  ) {}

  @Get()
  @Answers(parameterList)
  async list(): Promise<ParameterList> {
    return toParameterList(await this.views.now())
  }

  @Get('changes')
  @Answers(parameterChanges)
  async changes(): Promise<ParameterChange[]> {
    return (await this.views.history()).map((each) => toParameterChange(each))
  }

  @Post('change')
  @HttpCode(200)
  @Once()
  @RecentlyConfirmed()
  @Answers(done)
  async set(
    @Me() actor: Actor,
    @Body({ schema: changeParameterBody }) body: ChangeParameterBody,
  ): Promise<Done> {
    await this.change.execute(actor.accountId, body)
    return { done: true }
  }
}
