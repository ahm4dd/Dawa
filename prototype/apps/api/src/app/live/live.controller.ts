import { Controller, Sse } from '@nestjs/common'

import { LiveService } from './live.service.js'

import type { MessageEvent } from '@nestjs/common'
import type { Observable } from 'rxjs'

@Controller('v1/live')
export class LiveController {
  constructor(private readonly live: LiveService) {}

  /** For pages without a role: hears only what concerns everyone. */
  @Sse()
  stream(): Observable<MessageEvent> {
    return this.live.stream()
  }
}
