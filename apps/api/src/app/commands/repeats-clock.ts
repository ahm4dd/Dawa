import { Injectable } from '@nestjs/common'

import { Clock } from '@/app/clock/clock.js'

import { Repeats } from './repeats.js'

/** Forgets old keys. */
@Injectable()
export class RepeatsClock extends Clock {
  constructor(private readonly repeats: Repeats) {
    super()
  }

  protected async round(): Promise<void> {
    await this.repeats.forget()
  }
}
