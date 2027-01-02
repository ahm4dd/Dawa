import { Injectable, Logger } from '@nestjs/common'

import { failureOf } from '@/app/logging/failure.js'

import type { BeforeApplicationShutdown, OnApplicationBootstrap } from '@nestjs/common'

/**
 * Writes down what has ended because its time is over, and tells everyone (ADR-0006, the sweeper).
 * Nothing may depend on it being punctual: late actions are refused by the time itself.
 */
@Injectable()
export abstract class Clock implements OnApplicationBootstrap, BeforeApplicationShutdown {
  protected readonly everyMs: number = 10_000
  protected readonly logger = new Logger(this.constructor.name)
  #timer: NodeJS.Timeout | undefined
  #running: Promise<void> = Promise.resolve()

  protected abstract round(): Promise<void>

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
      this.#running = this.#next()
    }, this.everyMs)
  }

  async #next(): Promise<void> {
    try {
      await this.round()
    } catch (error) {
      const msg = 'This round has failed. The next one tries again'
      this.logger.error({ msg, err: failureOf(error) })
    }
    if (this.#timer) this.#plan()
  }
}
