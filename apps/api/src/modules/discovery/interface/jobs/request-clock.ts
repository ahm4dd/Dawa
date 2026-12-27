import { Injectable } from '@nestjs/common'

import { Clock } from '@/app/clock/clock.js'
import { EndOverdueRequestsHandler } from '@/modules/discovery/application/commands/end-overdue-requests.handler.js'
import { ForgetTypedNamesHandler } from '@/modules/discovery/application/commands/forget-typed-names.handler.js'

/** Ends the requests whose time is over, and forgets what was typed long ago. */
@Injectable()
export class RequestClock extends Clock {
  constructor(
    private readonly endOverdue: EndOverdueRequestsHandler,
    private readonly forgetTypedNames: ForgetTypedNamesHandler,
  ) {
    super()
  }

  protected async round(): Promise<void> {
    await this.endOverdue.execute()
    await this.forgetTypedNames.execute()
  }
}
