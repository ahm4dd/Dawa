import { setTimeout } from 'node:timers/promises'

import { Database } from '@dawa/database'
import { Injectable, Logger } from '@nestjs/common'
import { sql } from 'drizzle-orm'

import { LiveService } from '@/app/live/live.service.js'

const LONGEST_SILENCE_MS = 60_000
const LONGEST_ANSWER_MS = 2000

/** Can this server do its work now (NFR-OBS-04, ADR-0019)? */
@Injectable()
export class Readiness {
  readonly #logger = new Logger('Health')
  #wasReady = true
  #question: Promise<boolean> | undefined

  constructor(
    private readonly database: Database,
    private readonly live: LiveService,
  ) {}

  async isReady(): Promise<boolean> {
    const problem = await this.#problem()
    // Asked every few seconds, so only a change is worth a line.
    if (problem && this.#wasReady) this.#logger.error(problem)
    this.#wasReady = !problem
    return !problem
  }

  /** The database is at the newest version, because the server brings it there when it starts. */
  async #problem(): Promise<string | undefined> {
    if (this.live.silentFor() > LONGEST_SILENCE_MS) return 'The connection for live updates is dead'
    const answers = await Promise.race([
      // One question for everybody, or a database that hangs would collect them.
      (this.#question ??= this.#asksDatabase().finally(() => {
        this.#question = undefined
      })),
      setTimeout(LONGEST_ANSWER_MS, false, { ref: false }),
    ])
    return answers ? undefined : 'The database does not answer'
  }

  async #asksDatabase(): Promise<boolean> {
    try {
      await this.database.current.execute(sql`SELECT 1`)
      return true
    } catch {
      return false
    }
  }
}
