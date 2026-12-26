import { askBody } from '@dawa/contracts'
import { Controller, Get, HttpCode, Post } from '@nestjs/common'

import { DemoPatient, IdParam, JsonBody } from '@/app/http/input.js'
import { RequestService } from '@/modules/discovery/application/request.service.js'
import { toPharmacyDetails } from '@/modules/pharmacy/index.js'

import type { AskBody, Created, Done, PatientRequest } from '@dawa/contracts'

@Controller('v1/requests')
export class PatientRequestController {
  constructor(private readonly requests: RequestService) {}

  @Post()
  async ask(@DemoPatient() patientId: string, @JsonBody(askBody) body: AskBody): Promise<Created> {
    return { id: await this.requests.ask(patientId, body.medicineId, body.packs) }
  }

  @Get()
  async list(@DemoPatient() patientId: string): Promise<PatientRequest[]> {
    const views = await this.requests.listForPatient(patientId)
    return views.map(({ id, medicine, packs, askedAt, asked, answered, offers, closed }) => ({
      id,
      medicine,
      packs,
      askedAt: askedAt.toISOString(),
      progress: { asked, answered },
      offers: offers.map((card) => ({ pharmacy: toPharmacyDetails(card) })),
      closed,
    }))
  }

  @Post(':requestId/close')
  @HttpCode(200)
  async close(
    @DemoPatient() patientId: string,
    @IdParam('requestId') requestId: string,
  ): Promise<Done> {
    await this.requests.close(patientId, requestId)
    return { done: true }
  }
}
