import { AsyncLocalStorage } from 'node:async_hooks'

import { Injectable, Logger } from '@nestjs/common'

import type { FastifyReply, FastifyRequest } from 'fastify'

type Inside = (work: () => void) => void

/** One line for each answer of the API: which route, how it ended and how long it took. */
@Injectable()
export class AccessLog {
  readonly #logger = new Logger('Access')
  readonly #requests = new WeakMap<FastifyRequest, Inside>()

  /** The answer is over outside of the request, so this keeps the way back to who asked. */
  remember(request: FastifyRequest): void {
    this.#requests.set(request, AsyncLocalStorage.snapshot())
  }

  write(request: FastifyRequest, reply: FastifyReply): void {
    // The pattern, such as `/v1/pharmacies/:pharmacyId`, and never the address with its values.
    const { url: route = '' } = request.routeOptions
    if (!route.startsWith('/v1/')) return
    const line = {
      msg: 'answered',
      method: request.method,
      route,
      status: reply.statusCode,
      durationMs: Math.round(reply.elapsedTime),
    }
    const inside = this.#requests.get(request) ?? ((work) => work())
    inside(() => this.#logger.log(line))
  }
}
