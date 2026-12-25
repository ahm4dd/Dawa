import { answerBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { IdParam, JsonBody } from '@/app/http/input.js'
import { RequestService } from '@/modules/discovery/application/request.service.js'

import type { AnswerBody, Done, PharmacyRequest } from '@dawa/contracts'

@Controller('v1/pharmacies/:pharmacyId/broadcasts')
export class PharmacyBoardController {
  constructor(private readonly requests: RequestService) {}

  @Get()
  async list(@IdParam('pharmacyId') pharmacyId: string): Promise<PharmacyRequest[]> {
    const entries = await this.requests.listForPharmacy(pharmacyId)
    return entries.map(({ id, medicine, packs, askedAt, answer }) => ({
      id,
      medicine,
      packs,
      askedAt: askedAt.toISOString(),
      answer: answer && (answer === 'AVAILABLE' ? 'available' : 'unavailable'),
    }))
  }

  @Post(':broadcastId/responses')
  @HttpCode(200)
  async answer(
    @IdParam('pharmacyId') pharmacyId: string,
    @IdParam('broadcastId') broadcastId: string,
    @JsonBody(answerBody) body: AnswerBody,
  ): Promise<Done> {
    const status = body.answer === 'available' ? 'AVAILABLE' : 'UNAVAILABLE'
    await this.requests.answer(pharmacyId, broadcastId, status)
    return { done: true }
  }
}
