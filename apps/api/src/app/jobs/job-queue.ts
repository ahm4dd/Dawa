import { Database } from '@dawa/database'
import { Injectable, Logger } from '@nestjs/common'
import { sql } from 'drizzle-orm'
import { fromDrizzle, fromPglite, PgBoss } from 'pg-boss'

import { Settings } from '@/app/config/settings.js'
import { failureOf } from '@/app/logging/failure.js'
import { ActingAs } from '@/shared-kernel/acting-as.js'

import { asError } from './as-error.js'

import type { Job, JobOptions, Jobs } from '@/shared-kernel/jobs.js'
import type {
  BeforeApplicationShutdown,
  OnApplicationBootstrap,
  OnModuleInit,
} from '@nestjs/common'
import type { SQL } from 'drizzle-orm'

type Data = Readonly<Record<string, string>>
type Work = (data: Data) => Promise<void>

/** How often it is tried again, and how long to wait before the first time. */
export interface Retries {
  readonly times: number
  readonly seconds: number
  /** How many run at the same time, for work that waits for somebody else. Otherwise one. */
  readonly atOnce?: number
}

const LONGEST_WAIT_S = 300
/** Shorter than the longest stop, so that no work is cut off while the server stops. */
const LONGEST_WORK_S = 20
const LONGEST_STOP_MS = 30_000
const DAY_S = 86_400
/**
 * A new job is announced, and pg-boss sets a timer for one that waits. One that a dead server had is
 * only found by looking, and with its own numbers that is every 30 seconds. Whoever has done one job
 * looks for the next at once. Otherwise, of many that come together, only one is done every 2 seconds.
 */
const LOOKS = {
  pollingIntervalSeconds: 2,
  notifyPollingIntervalSeconds: 2,
  burstWhenBatchFull: true,
}

/** Jobs in our own database with pg-boss (ADR-0005). It keeps its tables in the schema `pgboss`. */
@Injectable()
export class JobQueue
  implements Jobs, OnModuleInit, OnApplicationBootstrap, BeforeApplicationShutdown
{
  readonly #logger = new Logger('Jobs')
  readonly #boss: PgBoss
  readonly #workers = new Map<string, { readonly work: Work; readonly retries: Retries }>()
  #isStarted = false

  constructor(
    private readonly database: Database,
    private readonly acting: ActingAs,
    private readonly settings: Settings,
  ) {
    const { source } = database
    this.#boss = new PgBoss({
      ...('url' in source
        ? { connectionString: source.url, max: 3 }
        : { db: fromPglite(source.embedded), backend: 'pglite' as const }),
      schema: 'pgboss',
      schedule: false,
      useListenNotify: true,
    })
    this.#boss.on('error', (error) => {
      this.#logger.error({ msg: 'The queue has a problem', err: failureOf(asError(error)) })
    })
    // Without its data, which can hold the values of a query.
    this.#boss.on('warning', ({ message }) => {
      this.#logger.warn(`The queue warns: ${message}`)
    })
  }

  /** In a constructor: when the server starts, each kind gets its queue. */
  register<Known extends Data>(
    job: Job<Known>,
    retries: Retries,
    work: (data: Known) => Promise<void>,
  ): void {
    if (this.#isStarted) throw new Error(`Too late to register ${job.name}`)
    if (this.#workers.has(job.name)) throw new Error(`Two workers for ${job.name}`)
    // Only `add` writes jobs, and it asks for the same type.
    this.#workers.set(job.name, { work: work as unknown as Work, retries })
  }

  async add<Known extends Data>(
    job: Job<Known>,
    data: Known,
    { from, retries }: JobOptions = {},
  ): Promise<void> {
    // The embedded database has one connection. The package would use it to look for the queue, and
    // wait for this transaction for ever.
    if (!this.#workers.has(job.name)) throw new Error(`Nobody does jobs of the kind ${job.name}`)
    const transaction = this.database.inTransaction
    // Our type covers both databases, so it does not say what a query gives back.
    const execute = async (query: unknown): Promise<{ rows: unknown[] }> =>
      (await transaction.execute(query as SQL)) as { rows: unknown[] }
    const id = await this.#boss.send(job.name, data, {
      db: fromDrizzle({ execute }, sql),
      ...(from && { startAfter: from }),
      ...(retries !== undefined && { retryLimit: retries }),
    })
    if (id === null) throw new Error(`The queue did not take a job of the kind ${job.name}`)
  }

  async onModuleInit(): Promise<void> {
    this.#isStarted = true
    await this.#boss.start()
    for (const [name, { retries }] of this.#workers) {
      const options = {
        retryLimit: retries.times,
        retryDelay: retries.seconds,
        retryBackoff: true,
        retryDelayMax: LONGEST_WAIT_S,
        expireInSeconds: LONGEST_WORK_S,
        deleteAfterSeconds: DAY_S,
        // At once, and not only when the worker looks again.
        notify: true,
      }
      await this.#boss.createQueue(name, options)
      // For a queue from an earlier start, with other numbers.
      await this.#boss.updateQueue(name, options)
    }
  }

  async onApplicationBootstrap(): Promise<void> {
    if (!this.settings.doesJobs) return
    for (const [name, { work, retries }] of this.#workers) {
      const options = { ...LOOKS, localConcurrency: retries.atOnce ?? 1 }
      await this.#boss.work<Data>(name, options, async (jobs) => {
        for (const { data } of jobs) await this.#run(name, work, data)
      })
    }
  }

  /** Before the database closes. It waits for work that has begun; the rest waits for the next start. */
  async beforeApplicationShutdown(): Promise<void> {
    await this.#boss.stop({ graceful: true, timeout: LONGEST_STOP_MS })
  }

  /**
   * Finds jobs that a server took and never finished. The package does it by itself, at most once a
   * minute for each kind, so a second call does nothing. Only a test cannot wait for it.
   */
  async lookAfter(): Promise<void> {
    for (const name of this.#workers.keys()) await this.#boss.supervise(name)
  }

  async #run(name: string, work: Work, data: Data): Promise<void> {
    const err = await this.acting.asSystem(async () => work(data)).then(() => null, failureOf)
    if (!err) return
    this.#logger.warn({ msg: `A job has failed: ${name}`, err })
    // The queue stores the whole error, and that of a query repeats the values (NFR-OBS-06).
    throw new Error(err.code ?? err.type)
  }
}
