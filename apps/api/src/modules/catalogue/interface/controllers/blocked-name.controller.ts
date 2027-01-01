import { allowNameBody, blockedNames, blockNameBody, done } from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common'

import { Allow, Me, RecentlyConfirmed } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers } from '@/app/http/shapes.js'
import { AllowNameHandler } from '@/modules/catalogue/application/commands/allow-name.handler.js'
import { BlockNameHandler } from '@/modules/catalogue/application/commands/block-name.handler.js'
import { BlockedNameRepository } from '@/modules/catalogue/application/ports/blocked-name.repository.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { AllowNameBody, BlockedName, BlockNameBody, Done } from '@dawa/contracts'

/** The names that administrators have blocked (FR-CAT-021). A name never stands in an address. */
@Controller('v1/blocked-names')
@Allow('catalogue.manage')
export class BlockedNameController {
  constructor(
    private readonly names: BlockedNameRepository,
    private readonly block: BlockNameHandler,
    private readonly allow: AllowNameHandler,
  ) {}

  @Get()
  @Answers(blockedNames)
  async list(): Promise<BlockedName[]> {
    return (await this.names.list()).map(({ at, ...name }) => ({ ...name, at: at.toISOString() }))
  }

  @Post('block')
  @HttpCode(200)
  @Once()
  @RecentlyConfirmed()
  @Answers(done)
  async add(
    @Me() actor: Actor,
    @Body({ schema: blockNameBody }) { name }: BlockNameBody,
  ): Promise<Done> {
    await this.block.execute(actor.accountId, name)
    return { done: true }
  }

  @Post('allow')
  @HttpCode(200)
  @Once()
  @RecentlyConfirmed()
  @Answers(done)
  async remove(
    @Me() actor: Actor,
    @Body({ schema: allowNameBody }) { key }: AllowNameBody,
  ): Promise<Done> {
    await this.allow.execute(actor.accountId, key)
    return { done: true }
  }
}
