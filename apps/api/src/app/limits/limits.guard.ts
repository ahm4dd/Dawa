import { Injectable } from '@nestjs/common'
import { ThrottlerGuard } from '@nestjs/throttler'

import { DomainError } from '@/shared-kernel/domain-error.js'

/** The guard of NestJS, with our own error. It also sets the `Retry-After` header. */
@Injectable()
export class LimitsGuard extends ThrottlerGuard {
  protected override async throwThrottlingException(): Promise<void> {
    throw new DomainError('too-many-tries', 'Too many requests from this address')
  }
}
