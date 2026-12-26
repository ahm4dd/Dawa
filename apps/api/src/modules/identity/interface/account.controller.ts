import { newPasskey, z } from '@dawa/contracts'
import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common'

import { Allow, Me, RecentlyConfirmed } from '@/app/access/allow.js'
import { checked, JsonBody } from '@/app/http/input.js'
import { SignIn } from '@/modules/identity/application/sign-in.js'

import type { Actor } from '@/shared-kernel/actor.js'
import type { Done, NewPasskey, OwnPasskey, PasskeyOptions, SignInPlace } from '@dawa/contracts'

const opaqueId = checked(z.string().regex(/^[\w-]{1,1400}$/u))

/** What a person has for signing in. Every route takes the account from the session. */
@Controller('v1/account')
@Allow('account.manage')
export class AccountController {
  constructor(private readonly signIn: SignIn) {}

  @Get('places')
  async places(@Me() actor: Actor): Promise<SignInPlace[]> {
    const sessions = await this.signIn.places(actor)
    return sessions.map(({ id, createdAt, lastActiveAt, metadata }) => ({
      id,
      device: typeof metadata?.['device'] === 'string' ? metadata['device'] : null,
      signedInAt: createdAt.toISOString(),
      lastActiveAt: lastActiveAt.toISOString(),
      isThis: id === actor.sessionId,
    }))
  }

  @Post('places/:placeId/end')
  @HttpCode(200)
  async endPlace(@Me() actor: Actor, @Param('placeId', opaqueId) placeId: string): Promise<Done> {
    await this.signIn.endPlace(actor, placeId)
    return { done: true }
  }

  @Get('passkeys')
  async passkeys(@Me() actor: Actor): Promise<OwnPasskey[]> {
    const passkeys = await this.signIn.ownPasskeys(actor)
    return passkeys.map(({ id, createdAt, lastUsedAt }) => ({
      id,
      createdAt: createdAt.toISOString(),
      lastUsedAt: lastUsedAt?.toISOString() ?? null,
    }))
  }

  @Post('passkeys/options')
  @RecentlyConfirmed()
  @HttpCode(200)
  async passkeyOptions(@Me() actor: Actor): Promise<PasskeyOptions> {
    return { ...(await this.signIn.newPasskeyOptions(actor)) }
  }

  @Post('passkeys')
  @RecentlyConfirmed()
  @HttpCode(200)
  async addPasskey(@Me() actor: Actor, @JsonBody(newPasskey) passkey: NewPasskey): Promise<Done> {
    await this.signIn.addPasskey(actor, passkey)
    return { done: true }
  }

  @Post('passkeys/:passkeyId/remove')
  @RecentlyConfirmed()
  @HttpCode(200)
  async removePasskey(
    @Me() actor: Actor,
    @Param('passkeyId', opaqueId) passkeyId: string,
  ): Promise<Done> {
    await this.signIn.removePasskey(actor, passkeyId)
    return { done: true }
  }
}
