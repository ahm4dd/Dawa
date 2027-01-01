import { done, recalls, recordRecallBody } from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common'

import { Allow, Me, RecentlyConfirmed } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { EndRecallHandler } from '@/modules/catalogue/application/commands/end-recall.handler.js'
import { RecordRecallHandler } from '@/modules/catalogue/application/commands/record-recall.handler.js'
import { RecallRepository } from '@/modules/catalogue/application/ports/recall.repository.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { Done, Recall, RecordRecallBody } from '@dawa/contracts'

/** What authorities have recalled (FR-ADM-040). Pharmacies see it at the medicine itself. */
@Controller('v1/recalls')
@Allow('recalls.manage')
export class RecallController {
  constructor(
    private readonly stored: RecallRepository,
    private readonly record: RecordRecallHandler,
    private readonly endRecall: EndRecallHandler,
  ) {}

  @Get()
  @Answers(recalls)
  async list(): Promise<Recall[]> {
    return (await this.stored.list()).map(({ medicine, recordedAt, endedAt, ...recall }) => ({
      ...recall,
      medicine: { ...medicine, recalls: undefined },
      recordedAt: recordedAt.toISOString(),
      endedAt: endedAt?.toISOString() ?? null,
    }))
  }

  @Post()
  @HttpCode(200)
  @Once()
  @RecentlyConfirmed()
  @Answers(done)
  async add(
    @Me() actor: Actor,
    @Body({ schema: recordRecallBody }) body: RecordRecallBody,
  ): Promise<Done> {
    await this.record.execute(actor.accountId, body)
    return { done: true }
  }

  @Post(':recallId/end')
  @HttpCode(200)
  @Once()
  @RecentlyConfirmed()
  @Answers(done)
  async end(@Me() actor: Actor, @Param('recallId', ID) recallId: string): Promise<Done> {
    await this.endRecall.execute(actor.accountId, recallId)
    return { done: true }
  }
}
