import { Injectable, Logger } from '@nestjs/common'

import { RequestService } from './request.service.js'

import type { OnApplicationBootstrap, BeforeApplicationShutdown } from '@nestjs/common'

const EVERY_MS = 10_000

/**
 * Writes down which requests have ended, and tells everyone (ADR-0006, the sweeper). Nothing
 * depends on it being punctual: late actions are refused by the time itself.
 */
@Injectable()
export class RequestClock implements OnApplicationBootstrap, BeforeApplicationShutdown {
  readonly #logger = new Logger(RequestClock.name)
  #timer: NodeJS.Timeout | undefined
  #running: Promise<void> = Promise.resolve()

  constructor(private readonly requests: RequestService) {}

  onApplicationBootstrap(): void {
    this.#plan()
  }

  /** Before the database closes. */
  async beforeApplicationShutdown(): Promise<void> {
    clearTimeout(this.#timer)
    this.#timer = undefined
    await this.#running
  }

  /** The next round starts after this one, so a slow database never has two at once. */
  #plan(): void {
    this.#timer = setTimeout(() => {
      this.#running = this.#round()
    }, EVERY_MS)
  }

  async #round(): Promise<void> {
    try {
      await this.requests.endOverdue()
    } catch (error) {
      this.#logger.error('Could not end the overdue requests', error)
    }
    if (this.#timer) this.#plan()
  }
}
