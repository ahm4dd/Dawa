import { health } from '@dawa/contracts'
import { Public } from '@nestjs/authentication'
import { Controller, Get, HttpStatus, Res } from '@nestjs/common'

import { Answers } from '@/app/http/shapes.js'

import { Readiness } from './readiness.js'

import type { Health } from '@dawa/contracts'
import type { FastifyReply } from 'fastify'

/** For the platform that runs the server. Without `/v1`, because it is not part of the API. */
@Controller('health')
@Public()
export class HealthController {
  constructor(private readonly readiness: Readiness) {}

  @Get('live')
  @Answers(health)
  live(): Health {
    return { ok: true }
  }

  @Get('ready')
  @Answers(health)
  async ready(@Res({ passthrough: true }) reply: FastifyReply): Promise<Health> {
    const ok = await this.readiness.isReady()
    if (!ok) reply.status(HttpStatus.SERVICE_UNAVAILABLE)
    return { ok }
  }
}
