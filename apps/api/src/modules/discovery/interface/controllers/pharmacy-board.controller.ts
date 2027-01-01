import {
  answerBody,
  changeBody,
  done,
  earlierRequests,
  earlierSearch,
  pharmacyRequestList,
} from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common'

import { ActingMember, Allow } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { ChangeResponseHandler } from '@/modules/discovery/application/commands/change-response.handler.js'
import { RespondToBroadcastHandler } from '@/modules/discovery/application/commands/respond-to-broadcast.handler.js'
import { RequestViews } from '@/modules/discovery/application/queries/request-views.js'
import {
  toEarlierRequests,
  toGivenAnswer,
  toPharmacyRequest,
} from '@/modules/discovery/interface/mappers/request-mappers.js'

import type { Member } from '@/shared-kernel/actor.js'
import type {
  AnswerBody,
  Done,
  EarlierRequests,
  EarlierSearch,
  LineAnswer,
  PharmacyRequest,
} from '@dawa/contracts'

@Controller('v1/pharmacies/:pharmacyId/broadcasts')
@Allow('pharmacy.serve')
export class PharmacyBoardController {
  constructor(
    private readonly respond: RespondToBroadcastHandler,
    private readonly changeResponse: ChangeResponseHandler,
    private readonly views: RequestViews,
  ) {}

  @Get()
  @Answers(pharmacyRequestList)
  async list(@Param('pharmacyId', ID) pharmacyId: string): Promise<PharmacyRequest[]> {
    const entries = await this.views.listForPharmacy(pharmacyId)
    return entries.map((entry) => toPharmacyRequest(entry))
  }

  /** FR-RSP-015. It only reads. A `POST`, so that what somebody types stands in no address. */
  @Post('search')
  @Answers(earlierRequests)
  @HttpCode(200)
  async search(
    @Param('pharmacyId', ID) pharmacyId: string,
    @Body({ schema: earlierSearch }) body: EarlierSearch,
  ): Promise<EarlierRequests> {
    return toEarlierRequests(await this.views.findEarlier(pharmacyId, body))
  }

  @Post(':broadcastId/responses')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async answer(
    @ActingMember() member: Member,
    @Param('broadcastId', ID) broadcastId: string,
    @Body({ schema: answerBody }) body: AnswerBody,
  ): Promise<Done> {
    await this.respond.execute(member, broadcastId, body.answers.map(toGivenAnswer))
    return { done: true }
  }

  /** A route of its own: a second answer by mistake stays refused (INV-05). */
  @Post(':broadcastId/responses/change')
  @Answers(done)
  @HttpCode(200)
  @Once()
  async change(
    @ActingMember() member: Member,
    @Param('broadcastId', ID) broadcastId: string,
    @Body({ schema: changeBody }) body: LineAnswer,
  ): Promise<Done> {
    await this.changeResponse.execute(member, broadcastId, toGivenAnswer(body))
    return { done: true }
  }
}
