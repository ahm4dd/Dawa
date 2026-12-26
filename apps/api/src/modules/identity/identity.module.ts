import { AuthenticationModule } from '@nestjs/authentication'
import { Global, Module } from '@nestjs/common'

import { Settings } from '@/app/config/settings.js'
import { SessionWatch } from '@/app/live/session-watch.js'

import { AccountRepository } from './application/account.repository.js'
import { InvitationService } from './application/invitation.service.js'
import { NoDemoAccounts } from './application/no-demo-accounts.js'
import { Passkeys } from './application/passkeys.js'
import { PeopleService } from './application/people.service.js'
import { Sessions } from './application/sessions.js'
import { SignIn } from './application/sign-in.js'
import { describeDevice } from './domain/device.js'
import { SESSION_LIMITS } from './domain/session-limits.js'
import { DrizzleAccountRepository } from './infrastructure/drizzle-account.repository.js'
import { DrizzleAuthenticationStore } from './infrastructure/drizzle-authentication-store.js'
import { NestPasskeys } from './infrastructure/nest-passkeys.js'
import { NestSessions } from './infrastructure/nest-sessions.js'
import { AccountController } from './interface/account.controller.js'
import { Addresses } from './interface/addresses.js'
import { JoinController } from './interface/join.controller.js'
import { PeopleController } from './interface/people.controller.js'
import { SessionAuthentication } from './interface/session-authentication.js'
import { SessionController } from './interface/session.controller.js'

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
