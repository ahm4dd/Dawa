import { Database } from '@dawa/database'
import { Injectable } from '@nestjs/common'
import { sql } from 'drizzle-orm'
import { filter, interval, map, merge, of, Subject, takeUntil } from 'rxjs'

import type { LiveEvent, LiveTopic } from '@dawa/contracts'
import type { StopListening } from '@dawa/database'
import type { BeforeApplicationShutdown, MessageEvent, OnModuleInit } from '@nestjs/common'
import type { Observable } from 'rxjs'

const CHANNEL = 'dawa_live'
const EVERYONE = '*'
const HEARTBEAT_MS = 25_000

/** Who may hear an update. A topic holds an opaque ID and never leaves the server. */
export type Topic = LiveTopic | typeof EVERYONE

/** Tells browsers that something changed, through PostgreSQL LISTEN/NOTIFY (ADR-0012). */
@Injectable()
export class LiveService implements OnModuleInit, BeforeApplicationShutdown {
  readonly #events = new Subject<{ topic: string; event: LiveEvent }>()
  readonly #ended = new Subject<void>()
  #stop: StopListening = async () => {}

  constructor(private readonly database: Database) {}

  async onModuleInit(): Promise<void> {
    this.#stop = await this.database.listen(CHANNEL, (payload) => {
      const [event, topic] = payload.split(' ')
      if (topic) this.#events.next({ event: event === 'reset' ? 'reset' : 'changed', topic })
    })
  }

  /** Inside a transaction, browsers hear about it only after the commit. */
  async publish(topics: readonly Topic[], event: LiveEvent = 'changed'): Promise<void> {
    for (const topic of new Set(topics)) {
      await this.database.current.execute(sql`SELECT pg_notify(${CHANNEL}, ${`${event} ${topic}`})`)
    }
  }

  async publishToEveryone(event: LiveEvent): Promise<void> {
    await this.publish([EVERYONE], event)
  }

  /** The updates for everyone, and for these topics. */
  stream(topics: readonly Topic[]): Observable<MessageEvent> {
    const wanted = new Set<string>([EVERYONE, ...topics])
    const updates = this.#events.pipe(filter(({ topic }) => wanted.has(topic)))
    // The first message makes the browser fetch what it missed while it was away.
    const hello = of({ event: 'changed', topic: EVERYONE })
    return merge(
      merge(hello, updates).pipe(
        map(({ event, topic }): MessageEvent => ({ data: `${event} ${topic}` })),
      ),
      interval(HEARTBEAT_MS).pipe(map((): MessageEvent => ({ type: 'heartbeat', data: '' }))),
    ).pipe(takeUntil(this.#ended))
  }

  /** Ends open streams, or the server would wait for them when it stops. */
  async beforeApplicationShutdown(): Promise<void> {
    this.#ended.next()
    await this.#stop()
  }
}
