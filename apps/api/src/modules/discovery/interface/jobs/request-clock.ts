import { Injectable } from '@nestjs/common'

import { Clock } from '@/app/clock/clock.js'
import { RequestService } from '@/modules/discovery/application/request.service.js'

/** Ends the requests whose time is over. */
@Injectable()
export class RequestClock extends Clock {
  constructor(private readonly requests: RequestService) {
    super()
  }

  protected async round(): Promise<void> {
    await this.requests.endOverdue()
  }
}
