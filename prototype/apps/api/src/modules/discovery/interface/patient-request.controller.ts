import { askBody } from '@dawa/contracts'
import { Controller, Get, Post } from '@nestjs/common'

import { DemoPatient, JsonBody } from '@/app/http/input.js'
import { RequestService } from '@/modules/discovery/application/request.service.js'

import type { AskBody, Created, PatientRequest } from '@dawa/contracts'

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
    return views.map(({ id, medicine, packs, askedAt, asked, answered, offers }) => ({
      id,
      medicine,
      packs,
      askedAt: askedAt.toISOString(),
      progress: { asked, answered },
      offers: offers.map((pharmacy) => ({ pharmacy })),
    }))
  }
}
