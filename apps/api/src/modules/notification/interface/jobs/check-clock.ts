import { Injectable } from '@nestjs/common'

import { Clock } from '@/app/clock/clock.js'
import { CheckAlertsHandler } from '@/modules/notification/application/commands/check-alerts.handler.js'

/** Sees when a pharmacy opens, and when its devices fall silent. */
@Injectable()
export class CheckClock extends Clock {
  /** Nobody waits for it, and it looks at every open pharmacy. */
  protected override readonly everyMs = 60_000

  constructor(private readonly checks: CheckAlertsHandler) {
    super()
  }

  protected async round(): Promise<void> {
    await this.checks.execute()
  }
}
