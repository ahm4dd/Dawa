import { AuthenticationRegistry, SessionCookieProvider } from '@nestjs/authentication'
import { Injectable } from '@nestjs/common'

import { CONFIRMED_AT } from '@/modules/identity/application/ports/sessions.js'
import { isSessionOver } from '@/modules/identity/domain/policies/session-limits.js'
import { Addresses } from '@/modules/identity/interface/auth/addresses.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { AuthenticationResult, SessionRecord } from '@nestjs/authentication'
import type { ExecutionContext } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'

/** Says who is behind the cookie of a request, freshly from the database every time. */
@Injectable()
export class SessionAuthentication extends SessionCookieProvider<Actor> {
  constructor(
    registry: AuthenticationRegistry,
    private readonly addresses: Addresses,
  ) {
    super()
    registry.registerProvider(this)
  }

  override async authenticate(
    context: ExecutionContext,
  ): Promise<AuthenticationResult<Actor, SessionRecord> | null> {
    const result = await super.authenticate(context)
    const request = context.switchToHttp().getRequest<FastifyRequest>()
    // The cookie of a patient is worth nothing at the address of the staff (ADR-0009).
    return result && this.addresses.isRight(request, result.user.kind) ? result : null
  }

  /** Null ends the session. */
  protected validate(session: SessionRecord): Actor | null {
    const { id, createdAt, extra, metadata } = session
    if (!extra?.isActive) return null
    const { actor, lastActiveAt } = extra
    if (isSessionOver(actor.kind, { createdAt, lastActiveAt }, new Date())) return null
    const confirmedAt = metadata?.[CONFIRMED_AT]
    return {
      ...actor,
      sessionId: id,
      confirmedAt: typeof confirmedAt === 'string' ? new Date(confirmedAt) : createdAt,
    }
  }
}
