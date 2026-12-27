import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { minutes, Throttle, ThrottlerModule } from '@nestjs/throttler'

import { Settings } from '@/app/config/settings.js'

import { LimitsGuard } from './limits.guard.js'

/** Many phones share one address, so the general limit is wide (NFR-SEC-06). */
const REQUESTS_PER_MINUTE = 600

/** For routes that check a passkey or a code. Together with 59-bit codes, guessing is hopeless. */
export const FewTries = (): MethodDecorator & ClassDecorator =>
  Throttle({ default: { limit: 100, ttl: minutes(15) } })

/** Its guard runs before the sign-in, because a refused sign-in must count too. */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [Settings],
      useFactory: (settings: Settings) => ({
        throttlers: [{ ttl: minutes(1), limit: REQUESTS_PER_MINUTE }],
        // The demo shows many pages on one computer.
        skipIf: () => settings.demo,
      }),
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: LimitsGuard }],
})
export class LimitsModule {}
