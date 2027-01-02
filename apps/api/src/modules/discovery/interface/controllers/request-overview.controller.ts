import { requestOverview } from '@dawa/contracts'
import { Controller, Get } from '@nestjs/common'

import { Allow } from '@/app/access/allow.js'
import { Answers } from '@/app/http/shapes.js'
import { RequestOverviewReader } from '@/modules/discovery/application/ports/request-overview-reader.js'

import type { RequestOverview } from '@dawa/contracts'

/** Of all pharmacies together, so only for those who may see every one of them (SRS §5.13). */
@Controller('v1/overview/requests')
@Allow('metrics.view')
export class RequestOverviewController {
  constructor(private readonly overview: RequestOverviewReader) {}

  @Get()
  @Answers(requestOverview)
  async read(): Promise<RequestOverview> {
    return this.overview.now()
  }
}
