import { answerBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { IdParam, JsonBody } from '@/app/http/input.js'
import { RequestService } from '@/modules/discovery/application/request.service.js'

import type { AnswerBody, Done, PharmacyRequest } from '@dawa/contracts'

const STATUS = { available: 'AVAILABLE', unavailable: 'UNAVAILABLE' } as const

@Controller('v1/pharmacies/:pharmacyId/broadcasts')
export class PharmacyBoardController {
  constructor(private readonly requests: RequestService) {}

  @Get()
  async list(@IdParam('pharmacyId') pharmacyId: string): Promise<PharmacyRequest[]> {
    const entries = await this.requests.listForPharmacy(pharmacyId)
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
  async answer(
    @IdParam('pharmacyId') pharmacyId: string,
    @IdParam('broadcastId') broadcastId: string,
    @JsonBody(answerBody) body: AnswerBody,
  ): Promise<Done> {
    await this.requests.answer(pharmacyId, broadcastId, STATUS[body.answer])
    return { done: true }
  }

  /** A route of its own: a second answer by mistake stays refused (INV-05). */
  @Post(':broadcastId/responses/change')
  @HttpCode(200)
  async change(
    @IdParam('pharmacyId') pharmacyId: string,
    @IdParam('broadcastId') broadcastId: string,
    @JsonBody(answerBody) body: AnswerBody,
  ): Promise<Done> {
    await this.requests.changeAnswer(pharmacyId, broadcastId, STATUS[body.answer])
    return { done: true }
  }
}
