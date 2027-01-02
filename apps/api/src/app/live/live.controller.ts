import { Controller, Sse } from '@nestjs/common'
import { exhaustMap, filter, interval, merge, NEVER, takeUntil } from 'rxjs'

import { Allow, Me } from '@/app/access/allow.js'
import { LiveService } from '@/app/live/live.service.js'
import { SessionWatch } from '@/app/live/session-watch.js'

import type { Topic } from '@/app/live/live.service.js'
import type { Actor } from '@/shared-kernel/actor.js'
import type { MessageEvent } from '@nestjs/common'
import type { Observable } from 'rxjs'

const CHECK_MS = 60_000

@Controller('v1/streams')
export class LiveController {
  constructor(
    private readonly live: LiveService,
    private readonly sessions: SessionWatch,
  ) {}

  /** The server chooses the topics: a browser cannot ask for the news of somebody else. */
  @Sse()
  @Allow('live.listen')
  stream(@Me() actor: Actor): Observable<MessageEvent> {
    return this.live.stream(topicsOf(actor)).pipe(takeUntil(this.#noLongerSignedIn(actor)))
  }

  /** A stream can stay open for days, so it must notice by itself that the session is over. */
  #noLongerSignedIn({ accountId, sessionId }: Actor): Observable<unknown> {
    const expired = sessionId
      ? interval(CHECK_MS).pipe(
          exhaustMap(async () => this.sessions.isOver(sessionId)),
          filter(Boolean),
        )
      : NEVER
    return merge(this.live.whenSignedOut(accountId), expired)
  }
}

const topicsOf = ({ accountId, kind, memberships }: Actor): Topic[] =>
  kind === 'patient'
    ? [`patient:${accountId}`]
    : memberships.map(({ pharmacyId }): Topic => `pharmacy:${pharmacyId}`)
