import { liveTopics } from '@dawa/contracts'
import { Controller, Query, Sse } from '@nestjs/common'

import { checked } from '@/app/http/input.js'
import { LiveService } from '@/app/live/live.service.js'

import type { LiveTopic } from '@dawa/contracts'
import type { MessageEvent } from '@nestjs/common'
import type { Observable } from 'rxjs'

@Controller('v1/streams')
export class LiveController {
  constructor(private readonly live: LiveService) {}

  /** A browser cannot send headers with a stream, so the topics are in the address. */
  @Sse()
  stream(@Query('topic', checked(liveTopics)) topics: LiveTopic[]): Observable<MessageEvent> {
    return this.live.stream(topics)
  }
}
