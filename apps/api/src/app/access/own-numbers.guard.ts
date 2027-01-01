import { Injectable } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'
import { DomainError } from '@/shared-kernel/domain-error.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { CanActivate, ExecutionContext } from '@nestjs/common'

/**
 * While the study measures how pharmacies answer, they do not see it: that could change how they do
 * (CR-39). Administrators do. Runs after sign-in and permissions, which are global guards.
 */
@Injectable()
export class OwnNumbersGuard implements CanActivate {
  constructor(private readonly settings: Settings) {}

  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<{ user?: Actor | null }>()
    if (user?.kind !== 'admin' && !this.settings.showsOwnNumbers) {
      throw new DomainError('forbidden', 'Pharmacies do not see their numbers during the study')
    }
    return true
  }
}
