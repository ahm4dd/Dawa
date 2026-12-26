import { Injectable } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { AccountKind } from '@/shared-kernel/actor.js'
import type { FastifyRequest } from 'fastify'

/** Patients, staff and administrators have different addresses in production (ADR-0009). */
@Injectable()
export class Addresses {
  constructor(private readonly settings: Settings) {}

  /** On a developer's computer everybody shares one address, whatever it is called. */
  isRight(request: FastifyRequest, kind: AccountKind): boolean {
    const isShared = new Set(Object.values(this.settings.origins)).size === 1
    return isShared || new URL(this.settings.originOf(kind)).host === request.host
  }

  assertRight(request: FastifyRequest, kind: AccountKind): void {
    if (!this.isRight(request, kind)) {
      throw new DomainError('wrong-address', 'This account belongs to another address')
    }
  }

  /** The code stands after `#`, which a browser never sends: it is in no log on the way. */
  joinLink(kind: AccountKind, code: string): string {
    return `${this.settings.originOf(kind)}/join#${code}`
  }
}
