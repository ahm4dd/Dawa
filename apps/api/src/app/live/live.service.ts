import { randomUUID } from 'node:crypto'

import { Database } from '@dawa/database'
import { Injectable } from '@nestjs/common'
import { sql } from 'drizzle-orm'
import { filter, interval, map, merge, of, Subject, takeUntil } from 'rxjs'

import type { LiveNews } from '@/shared-kernel/live-news.js'
import type { LiveEvent, LiveTopic } from '@dawa/contracts'
import type { StopListening } from '@dawa/database'
import type { BeforeApplicationShutdown, MessageEvent, OnModuleInit } from '@nestjs/common'
import type { Observable } from 'rxjs'

const CHANNEL = 'dawa_live'
const EVERYONE = '*'
const HEARTBEAT_MS = 25_000
/** Only for ourselves: proves that the connection behind the live updates still hears something. */
const OWN_CHANNEL = 'dawa_heartbeat'
const OWN_HEARTBEAT_MS = 15_000

/** Who may hear an update. */
export type Topic = LiveTopic | typeof EVERYONE
/** Says on the server that an account was signed out. Browsers never hear it. */
const SIGNED_OUT = 'signed-out'

/** Tells browsers that something changed, through PostgreSQL LISTEN/NOTIFY (ADR-0012). */
@Injectable()
export class LiveService implements LiveNews, OnModuleInit, BeforeApplicationShutdown {
  readonly #events = new Subject<{ topic: string; event: LiveEvent }>()
  readonly #signedOut = new Subject<string>()
  readonly #ended = new Subject<void>()
  readonly #instance = randomUUID()
  #lastHeard = performance.now()
  #timer: NodeJS.Timeout | undefined
  #stop: StopListening = async () => {}

  constructor(private readonly database: Database) {}

  async onModuleInit(): Promise<void> {
    this.#stop = await this.database.listen({
      [CHANNEL]: (payload) => {
        const [event, topic] = payload.split(' ')
        if (event === SIGNED_OUT) this.#signedOut.next(topic ?? '')
        else if (topic) this.#events.next({ event: event === 'reset' ? 'reset' : 'changed', topic })
      },
      [OWN_CHANNEL]: (instance) => {
        if (instance === this.#instance) this.#lastHeard = performance.now()
      },
    })
    this.#lastHeard = performance.now()
    this.#timer = setInterval(() => {
      // If the database does not answer, nothing is heard, and the server is soon not ready.
      this.beat().catch(() => {})
    }, OWN_HEARTBEAT_MS)
  }

  /** Sends itself a sign of life through the database (ADR-0019). */
  async beat(): Promise<void> {
    await this.database.current.execute(sql`SELECT pg_notify(${OWN_CHANNEL}, ${this.#instance})`)
  }

  /** For how many milliseconds nothing of ourselves came back. */
  silentFor(): number {
    return performance.now() - this.#lastHeard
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

  /** Ends the open streams of an account. Its browsers connect again and are asked who they are. */
  async signOut(accountId: string): Promise<void> {
    await this.database.current.execute(
      sql`SELECT pg_notify(${CHANNEL}, ${`${SIGNED_OUT} ${accountId}`})`,
    )
  }

  /** Emits once when the account was signed out somewhere. */
  whenSignedOut(accountId: string): Observable<unknown> {
    return this.#signedOut.pipe(filter((signedOut) => signedOut === accountId))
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
    clearInterval(this.#timer)
    this.#ended.next()
    await this.#stop()
  }
}
