import { AuthenticationModule } from '@nestjs/authentication'
import { Global, Module } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'
import { SessionWatch } from '@/app/live/session-watch.js'

import { AccountRepository } from './application/ports/account.repository.js'
import { Passkeys } from './application/ports/passkeys.js'
import { Sessions } from './application/ports/sessions.js'
import { InvitationService } from './application/services/invitation.service.js'
import { NoDemoAccounts } from './application/services/no-demo-accounts.js'
import { PeopleService } from './application/services/people.service.js'
import { SignIn } from './application/services/sign-in.js'
import { describeDevice } from './domain/policies/device.js'
import { SESSION_LIMITS } from './domain/policies/session-limits.js'
import { NestPasskeys } from './infrastructure/adapters/nest-passkeys.js'
import { NestSessions } from './infrastructure/adapters/nest-sessions.js'
import { DrizzleAccountRepository } from './infrastructure/repositories/drizzle-account.repository.js'
import { DrizzleAuthenticationStore } from './infrastructure/repositories/drizzle-authentication-store.js'
import { Addresses } from './interface/auth/addresses.js'
import { SessionAuthentication } from './interface/auth/session-authentication.js'
import { AccountController } from './interface/controllers/account.controller.js'
import { JoinController } from './interface/controllers/join.controller.js'
import { PeopleController } from './interface/controllers/people.controller.js'
import { SessionController } from './interface/controllers/session.controller.js'

/** The web app of a developer runs at its own address and passes requests on. */
const DEVELOPMENT_ORIGIN = 'http://localhost:5173'

/** Accounts, invitations, passkeys and sessions (ADR-0025). */
@Global()
@Module({
  imports: [
    AuthenticationModule.forRootAsync({
      inject: [Settings],
      useFactory: ({ origins, passkeyDomain, production }: Settings) => ({
        session: {
          cookieName: '__Host-dawa_sid',
          // The longest of all limits. The shorter ones of staff and administrators are checked
          // with the person, in `SessionAuthentication`.
          absoluteTtl: SESSION_LIMITS.patient.total,
          idleTtl: SESSION_LIMITS.patient.idle,
          metadata: ({ headers }: { headers: { 'user-agent'?: string } }) => {
            const device = describeDevice(headers['user-agent'])
            return device ? { device } : {}
          },
        },
        passkey: {
          rpId: passkeyDomain,
          rpName: 'Dawa',
          origins: [
            ...new Set([...Object.values(origins), ...(production ? [] : [DEVELOPMENT_ORIGIN])]),
          ],
        },
      }),
    }),
  ],
  controllers: [SessionController, JoinController, AccountController, PeopleController],
  providers: [
    InvitationService,
    PeopleService,
    SignIn,
    NoDemoAccounts,
    Addresses,
    SessionAuthentication,
    DrizzleAuthenticationStore,
    { provide: AccountRepository, useClass: DrizzleAccountRepository },
    { provide: Passkeys, useClass: NestPasskeys },
    { provide: Sessions, useClass: NestSessions },
    { provide: SessionWatch, useExisting: SignIn },
  ],
  exports: [InvitationService, PeopleService, Addresses, SessionWatch],
})
export class IdentityModule {}
