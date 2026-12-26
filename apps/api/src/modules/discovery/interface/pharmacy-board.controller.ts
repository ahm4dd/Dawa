import { answerBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { ActingMember, Allow } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { IdParam, JsonBody } from '@/app/http/input.js'
import { RequestViews } from '@/modules/discovery/application/request-views.js'
import { RequestService } from '@/modules/discovery/application/request.service.js'

import type { Member } from '@/shared-kernel/actor.js'
import type { AnswerBody, Done, PharmacyRequest } from '@dawa/contracts'

const STATUS = { available: 'AVAILABLE', unavailable: 'UNAVAILABLE' } as const

@Controller('v1/pharmacies/:pharmacyId/broadcasts')
@Allow('pharmacy.serve')
export class PharmacyBoardController {
  constructor(
    private readonly requests: RequestService,
    private readonly views: RequestViews,
  ) {}

  @Get()
  async list(@IdParam('pharmacyId') pharmacyId: string): Promise<PharmacyRequest[]> {
    const entries = await this.views.listForPharmacy(pharmacyId)
    return entries.map(({ id, medicine, packs, askedAt, answer, answerUntil, closed }) => ({
      id,
      medicine,
      packs,
      askedAt: askedAt.toISOString(),
      answer: answer && (answer === 'AVAILABLE' ? 'available' : 'unavailable'),
      answerUntil: answerUntil.toISOString(),
      closed,
    }))
  }

  @Post(':broadcastId/responses')
  @HttpCode(200)
  @Once()
  async answer(
    @ActingMember() member: Member,
    @IdParam('broadcastId') broadcastId: string,
    @JsonBody(answerBody) body: AnswerBody,
  ): Promise<Done> {
    await this.requests.answer(member, broadcastId, STATUS[body.answer])
    return { done: true }
  }

  /** A route of its own: a second answer by mistake stays refused (INV-05). */
  @Post(':broadcastId/responses/change')
  @HttpCode(200)
  @Once()
  async change(
    @ActingMember() member: Member,
    @IdParam('broadcastId') broadcastId: string,
    @JsonBody(answerBody) body: AnswerBody,
  ): Promise<Done> {
    await this.requests.changeAnswer(member, broadcastId, STATUS[body.answer])
    return { done: true }
  }
}
