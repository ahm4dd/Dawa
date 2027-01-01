import { askBody, created, done, historyPart, patientRequestList } from '@dawa/contracts'
import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common'

import { Allow, PatientId } from '@/app/access/allow.js'
import { Once } from '@/app/commands/once.js'
import { Answers, ID } from '@/app/http/shapes.js'
import { CloseRequestHandler } from '@/modules/discovery/application/commands/close-request.handler.js'
import { SubmitRequestHandler } from '@/modules/discovery/application/commands/submit-request.handler.js'
import { RequestViews } from '@/modules/discovery/application/queries/request-views.js'
import { toPatientRequest } from '@/modules/discovery/interface/mappers/request-mappers.js'

import type { AskBody, Created, Done, HistoryPart, PatientRequest } from '@dawa/contracts'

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
  async list(
    @PatientId() patientId: string,
    @Query({ schema: historyPart }) { before }: HistoryPart,
  ): Promise<PatientRequest[]> {
    const views = await this.views.listForPatient(patientId, before)
    return views.map((view) => toPatientRequest(view))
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
