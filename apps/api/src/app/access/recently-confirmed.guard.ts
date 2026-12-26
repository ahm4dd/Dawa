import { Injectable } from '@nestjs/common'

import { DomainError } from '@/shared-kernel/domain-error.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { CanActivate, ExecutionContext } from '@nestjs/common'

export const CONFIRMATION_LASTS_MS = 15 * 60_000

/** Runs after sign-in and permissions, which are global guards. */
@Injectable()
export class RecentlyConfirmedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<{ user?: Actor | null }>()
    if (!user || Date.now() - user.confirmedAt.getTime() > CONFIRMATION_LASTS_MS) {
      throw new DomainError('confirm-first', 'Use the passkey again before this')
    }
    return true
  }
}
