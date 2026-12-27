import { askBody, created, done, patientRequestList } from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common'

import { Allow, PatientId } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { CloseRequestHandler } from '@/modules/discovery/application/commands/close-request.handler.js'
import { SubmitRequestHandler } from '@/modules/discovery/application/commands/submit-request.handler.js'
import { RequestViews } from '@/modules/discovery/application/queries/request-views.js'
import { toPharmacyDetails } from '@/modules/pharmacy/index.js'

import type { AskBody, Created, Done, PatientRequest } from '@dawa/contracts'

@Controller('v1/requests')
@Allow('requests.manage')
export class PatientRequestController {
  constructor(
    private readonly submit: SubmitRequestHandler,
    private readonly closeRequest: CloseRequestHandler,
    private readonly views: RequestViews,
  ) {}

  @Post()
  @Answers(created)
  @Once()
  async ask(
    @PatientId() patientId: string,
    @Body({ schema: askBody }) body: AskBody,
  ): Promise<Created> {
    return { id: await this.submit.execute(patientId, body.lines) }
  }

  @Get()
  @Answers(patientRequestList)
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
  @Answers(done)
  @HttpCode(200)
  @Once()
  async close(
    @PatientId() patientId: string,
    @Param('requestId', ID) requestId: string,
  ): Promise<Done> {
    await this.closeRequest.execute(patientId, requestId)
    return { done: true }
  }
}
