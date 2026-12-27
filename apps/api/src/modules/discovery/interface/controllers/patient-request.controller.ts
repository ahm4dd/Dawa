import { askBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { Allow, PatientId } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { IdParam, JsonBody } from '@/app/http/input.js'
import { RequestViews } from '@/modules/discovery/application/queries/request-views.js'
import { RequestService } from '@/modules/discovery/application/request.service.js'
import { toPharmacyDetails } from '@/modules/pharmacy/index.js'

import type { AskBody, Created, Done, PatientRequest } from '@dawa/contracts'

@Controller('v1/requests')
@Allow('requests.manage')
export class PatientRequestController {
  constructor(
    private readonly requests: RequestService,
    private readonly views: RequestViews,
  ) {}

  @Post()
  @Once()
  async ask(@PatientId() patientId: string, @JsonBody(askBody) body: AskBody): Promise<Created> {
    return { id: await this.requests.ask(patientId, body.lines) }
  }

  @Get()
  async list(@PatientId() patientId: string): Promise<PatientRequest[]> {
    const views = await this.views.listForPatient(patientId)
    return views.map((view) => ({
      id: view.id,
      reference: view.publicRef,
      lines: [...view.lines],
      askedAt: view.askedAt.toISOString(),
      progress: { asked: view.asked, answered: view.answered },
      offers: view.offers.map(({ pharmacy, lines }) => ({
        pharmacy: toPharmacyDetails(pharmacy),
        lines: lines.map(({ id, answeredAt }) => ({ id, answeredAt: answeredAt.toISOString() })),
      })),
      earlierOffers: view.earlierOffers.map(({ pharmacy, lineId, answeredAt, withdrawnAt }) => ({
        pharmacy,
        lineId,
        answeredAt: answeredAt.toISOString(),
        withdrawnAt: withdrawnAt?.toISOString() ?? null,
      })),
      answersUntil: view.answersUntil.toISOString(),
      expiresAt: view.expiresAt.toISOString(),
      closed: view.closed,
      ended: view.ended,
    }))
  }

  @Post(':requestId/close')
  @HttpCode(200)
  @Once()
  async close(
    @PatientId() patientId: string,
    @IdParam('requestId') requestId: string,
  ): Promise<Done> {
    await this.requests.close(patientId, requestId)
    return { done: true }
  }
}
