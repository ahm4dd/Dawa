import { Injectable } from '@nestjs/common'

import { Clock } from '@/app/clock/clock.js'
import { EndOverdueRequestsHandler } from '@/modules/discovery/application/commands/end-overdue-requests.handler.js'

/** Ends the requests whose time is over. */
@Injectable()
export class RequestClock extends Clock {
  constructor(private readonly endOverdue: EndOverdueRequestsHandler) {
    super()
  }

  protected async round(): Promise<void> {
    await this.endOverdue.execute()
  }
}
